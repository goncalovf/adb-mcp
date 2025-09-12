/* MIT License
 *
 * Copyright (c) 2025 Mike Chambers
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

const { entrypoints, UI } = require("uxp");
const { io } = require("./socket.io.js");
const app = require("indesign");

const APPLICATION = "indesign";
const PROXY_URL = "http://localhost:3001";

let socket = null;

const onCommandPacket = async (packet) => {
    let command = packet.command;

    let out = {
        senderId: packet.senderId,
    };

    try {
        //this will throw if an active document is required and not open
        //out.projectItems = await getProjectContentInfo();
        
    } catch (e) {
        out.status = "FAILURE";
        out.message = `Error calling ${command.action} : ${e}`;
    }

    return out;
};

function connectToServer() {
    console.log("🚀 Starting connection to:", PROXY_URL);
    console.log(" Application:", APPLICATION);
    
    try {
        // Add a promise rejection handler to catch any unhandled rejections
        const originalConsoleError = console.error;
        console.error = function(...args) {
            console.log("🔍 Console.error called:", ...args);
            originalConsoleError.apply(console, args);
        };

        socket = io(PROXY_URL, {
            transports: ["polling"], // Try polling instead of websocket
            timeout: 10000,
            forceNew: true,
            autoConnect: true
        });

        console.log("✅ Socket object created");
        console.log(" Socket connected:", socket.connected);
        console.log("🔄 Socket connecting:", socket.connecting);
        
        // Add a global unhandled promise rejection handler
        window.addEventListener('unhandledrejection', function(event) {
            console.error("🚨 Unhandled promise rejection:", event.reason);
            console.error("🚨 Promise:", event.promise);
            event.preventDefault(); // Prevent the default browser behavior
        });

        socket.on("connecting", () => {
            console.log("🔄 Socket is connecting...");
        });

        socket.on("connect", () => {
            updateButton();
            console.log("✅ Connected to server with ID:", socket.id);
            socket.emit("register", { application: APPLICATION });
        });

        socket.on("connect_error", (error) => {
            updateButton();
            console.error("❌ Connection error:", error);
            console.error("Error type:", error.type);
            console.error("Error description:", error.description);
            console.error("Error context:", error.context);
        });

        socket.on("disconnect", (reason) => {
            updateButton();
            console.log("🔌 Disconnected from server. Reason:", reason);
        });

        socket.on("error", (error) => {
            console.error(" Socket error:", error);
        });

        console.log("📋 Socket:", socket);
        
    } catch (error) {
        console.error("💥 Error creating socket:", error);
    }

    return socket;
}

function disconnectFromServer() {
    if (socket && socket.connected) {
        socket.disconnect();
        console.log("Disconnected from server");
    }
}

function sendResponsePacket(packet) {
    if (socket && socket.connected) {
        socket.emit("command_packet_response", {
            packet: packet,
        });
        return true;
    }
    return false;
}

function sendCommand(command) {
    if (socket && socket.connected) {
        socket.emit("app_command", {
            application: APPLICATION,
            command: command,
        });
        return true;
    }
    return false;
}

entrypoints.setup({
    panels: {
        vanilla: {
            show(node) {},
        },
    },
});

let updateButton = () => {
    let b = document.getElementById("btnStart");

    b.textContent = socket && socket.connected ? "Disconnect" : "Connect";
};

//Toggle button to make it start stop
document.getElementById("btnStart").addEventListener("click", () => {
    if (socket && socket.connected) {
        disconnectFromServer();
    } else {
        connectToServer();
    }
});

const CONNECT_ON_LAUNCH = "connectOnLaunch";
// Save checkbox state in localStorage
document
    .getElementById("chkConnectOnLaunch")
    .addEventListener("change", function (event) {
        window.localStorage.setItem(
            CONNECT_ON_LAUNCH,
            JSON.stringify(event.target.checked)
        );
    });

// Retrieve checkbox state
const getConnectOnLaunch = () => {
    return JSON.parse(window.localStorage.getItem(CONNECT_ON_LAUNCH)) || false;
};

// Set checkbox state on page load
document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("chkConnectOnLaunch").checked =
        getConnectOnLaunch();
});

window.addEventListener("load", (event) => {
    if (getConnectOnLaunch()) {
        connectToServer();
    }
});
