const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

const usersDB = []; 
const roomsDB = ['Geral']; 
const onlineUsers = {};
io.on('connection', (socket) => {
    console.log(`Nova conexão: ${socket.id}`);

    socket.on('register', ({ username, password }) => {
        if (usersDB.find(u => u.username === username)) {
            return socket.emit('auth_error', 'Usuário já existe.');
        }
        usersDB.push({ username, password });
        socket.emit('auth_success', 'Cadastro realizado com sucesso! Faça login.');
    });

    socket.on('login', ({ username, password }) => {
        const user = usersDB.find(u => u.username === username && u.password === password);
        if (user) {
            onlineUsers[socket.id] = { username, room: null };
            socket.emit('login_success', { username, rooms: roomsDB });
        } else {
            socket.emit('auth_error', 'Credenciais inválidas.');
        }
    });

    // 2. Gestão de Salas
    socket.on('create_room', (roomName) => {
        if (!roomsDB.includes(roomName)) {
            roomsDB.push(roomName);
            io.emit('room_list_update', roomsDB); 
        }
    });

    socket.on('join_room', (roomName) => {
        const user = onlineUsers[socket.id];
        if (!user) return;

        if (user.room) {
            socket.leave(user.room);
            updateRoomUsers(user.room);
        }

        user.room = roomName;
        socket.join(roomName);
        socket.emit('joined_room', roomName);
        updateRoomUsers(roomName);
    });

    socket.on('send_message', ({ room, content, recipients }) => {
        const sender = onlineUsers[socket.id]?.username;
        if (!sender) return;

        const messageData = {
            sender,
            content,
            isPrivate: recipients && recipients.length > 0,
            recipients: recipients || []
        };

        if (messageData.isPrivate) {
            const roomSockets = io.sockets.adapter.rooms.get(room);
            if (roomSockets) {
                for (const clientId of roomSockets) {
                    const clientUser = onlineUsers[clientId];
                    // Envia se o cliente for o remetente ou estiver na lista de destinatários
                    if (clientId === socket.id || recipients.includes(clientUser.username)) {
                        io.to(clientId).emit('receive_message', messageData);
                    }
                }
            }
        } else {
            io.to(room).emit('receive_message', messageData);
        }
    });

    socket.on('disconnect', () => {
        const user = onlineUsers[socket.id];
        if (user && user.room) {
            const roomToUpdate = user.room;
            delete onlineUsers[socket.id];
            updateRoomUsers(roomToUpdate);
        } else {
            delete onlineUsers[socket.id];
        }
    });

    function updateRoomUsers(roomName) {
        const usersInRoom = Object.values(onlineUsers)
            .filter(u => u.room === roomName)
            .map(u => u.username);
        io.to(roomName).emit('room_users_update', usersInRoom);
    }
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});