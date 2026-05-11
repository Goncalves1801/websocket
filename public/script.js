const socket = io();
let currentUser = '';
let currentRoom = '';

const authSection = document.getElementById('auth-section');
const dashboardSection = document.getElementById('dashboard-section');
const chatSection = document.getElementById('chat-section');
const authMsg = document.getElementById('auth-msg');

function register() {
    const user = document.getElementById('username').value;
    const pass = document.getElementById('password').value;
    socket.emit('register', { username: user, password: pass });
}

function login() {
    const user = document.getElementById('username').value;
    const pass = document.getElementById('password').value;
    currentUser = user;
    socket.emit('login', { username: user, password: pass });
}

socket.on('auth_error', (msg) => authMsg.innerText = msg);
socket.on('auth_success', (msg) => { authMsg.innerText = msg; authMsg.style.color = 'green'; });

socket.on('login_success', (data) => {
    authSection.style.display = 'none';
    dashboardSection.style.display = 'block';
    renderRooms(data.rooms);
});

function createRoom() {
    const roomName = document.getElementById('new-room-name').value;
    if (roomName) socket.emit('create_room', roomName);
}

socket.on('room_list_update', (rooms) => {
    renderRooms(rooms);
});

function renderRooms(rooms) {
    const list = document.getElementById('room-list');
    list.innerHTML = '';
    rooms.forEach(room => {
        const btn = document.createElement('button');
        btn.className = 'room-btn';
        btn.innerText = `Entrar em: ${room}`;
        btn.onclick = () => joinRoom(room);
        list.appendChild(btn);
    });
}

function joinRoom(roomName) {
    socket.emit('join_room', roomName);
}

socket.on('joined_room', (roomName) => {
    currentRoom = roomName;
    dashboardSection.style.display = 'none';
    chatSection.style.display = 'block';
    document.getElementById('current-room-name').innerText = `Sala: ${roomName}`;
    document.getElementById('messages').innerHTML = ''; 
});

function backToDashboard() {
    chatSection.style.display = 'none';
    dashboardSection.style.display = 'block';
}


socket.on('room_users_update', (users) => {
    const list = document.getElementById('online-users');
    list.innerHTML = '';
    users.forEach(user => {
        if (user !== currentUser) {
            const div = document.createElement('div');
            div.innerHTML = `<label><input type="checkbox" value="${user}" class="user-checkbox"> ${user}</label>`;
            list.appendChild(div);
        }
    });
});

function sendMessage() {
    const input = document.getElementById('message-input');
    const content = input.value.trim();
    if (!content) return;

    const checkboxes = document.querySelectorAll('.user-checkbox:checked');
    const recipients = Array.from(checkboxes).map(cb => cb.value);

    socket.emit('send_message', { room: currentRoom, content, recipients });
    input.value = '';
}

socket.on('receive_message', (data) => {
    const msgDiv = document.createElement('div');
    const typeClass = data.isPrivate ? 'private' : 'public';
    msgDiv.className = `message ${typeClass}`;
    
    let header = `<strong>${data.sender}</strong>`;
    if (data.isPrivate) {
        header += ` <em>(Privado para ${data.recipients.join(', ')})</em>`;
    }
    
    msgDiv.innerHTML = `${header}: ${data.content}`;
    
    const messagesContainer = document.getElementById('messages');
    messagesContainer.appendChild(msgDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
});