import store from 'store';
import { io } from 'socket.io-client';
const URL = import.meta.env.VITE_REACT_APP_SERVER_URL;
export const socket = io(URL, {
    autoConnect: false,
    transports: ["websocket"],
    query: {
        token: store.get("chattr"),
    },
});

 socket.io.on("reconnect_attempt", () => {
    console.log("Reconnecting to server...");
});

socket.io.on("reconnect", () => {
    // ...
});