import React, { useState, useRef, useEffect, useCallback } from "react";
import "./App.css";

export default function App() {
  const [servo1, setServo1] = useState(90);
  const [servo2, setServo2] = useState(90);
  const [connected, setConnected] = useState(false);
  const [characteristic, setCharacteristic] = useState(null);
  const [logs, setLogs] = useState([]);

  const joystickPos = useRef({ x: 0, y: 0 });
  const servoValues = useRef({ servo1: 90, servo2: 90 });

  // Connect to Micro:bit via BLE
  const connectDevice = async () => {
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: "BBC micro:bit" }],
        optionalServices: ["6e400001-b5a3-f393-e0a9-e50e24dcca9e"],
      });

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(
        "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
      );
      const txChar = await service.getCharacteristic(
        "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
      );

      setCharacteristic(txChar);
      setConnected(true);

      device.addEventListener("gattserverdisconnected", () => {
        setConnected(false);
        setCharacteristic(null);
        addLog("Disconnected");
      });

      addLog("Connected to Micro:bit ✅");
    } catch (err) {
      console.error("Connection failed:", err);
      addLog("Connection failed ❌");
    }
  };

  // Helper to add log to UI
  const addLog = (msg) => setLogs((prev) => [...prev, msg]);

  // Send string command
  const sendCommand = useCallback(async (cmd) => {
    if (connected && characteristic) {
      try {
        const encoder = new TextEncoder();
        await characteristic.writeValue(encoder.encode(cmd + "\n"));
        addLog(`Sent: ${cmd}`);
      } catch (err) {
        console.error("Send failed:", err);
        addLog(`Send failed: ${cmd}`);
      }
    }
  }, [connected, characteristic]);

  // Servo control
  const handleServo = (num, val) => {
    if (num === 1) setServo1(val);
    else setServo2(val);

    servoValues.current = { ...servoValues.current, [`servo${num}`]: val };
  };

  // Joystick control
  const handleJoystick = (x, y) => {
    joystickPos.current = { x, y };
  };

  // Send loop every 100ms
  useEffect(() => {
    const interval = setInterval(() => {
      if (connected) {
        const { x, y } = joystickPos.current;
        sendCommand(`LR:${x.toFixed(2)},FB:${y.toFixed(2)}`);
        sendCommand(`S1:${servoValues.current.servo1}`);
        sendCommand(`S2:${servoValues.current.servo2}`);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [connected, sendCommand]);

  return (
    <div className="container">
      <h1>R4M Controller</h1>

      <div className="connect-section">
        <div
          className="connection-indicator"
          style={{ backgroundColor: connected ? "#00ff99" : "#ff4444" }}
        ></div>
        <button onClick={connected ? null : connectDevice}>
          {connected ? "Connected" : "Connect"}
        </button>
      </div>

      <div className="control-row">
        <div className="servo-section">
          {[{ val: servo1, num: 1 }, { val: servo2, num: 2 }].map(
            ({ val, num }) => (
              <div key={num} className="slider-card">
                <p>Servo {num}: {val}°</p>
                <input
                  type="range"
                  min="0"
                  max="180"
                  value={val}
                  onChange={(e) => handleServo(num, parseInt(e.target.value))}
                />
                <div className="button-row">
                  {[0, 90, 180].map((a) => (
                    <button key={a} onClick={() => handleServo(num, a)}>{a}°</button>
                  ))}
                </div>
              </div>
            )
          )}
        </div>

        <Joystick onMove={handleJoystick} />
      </div>

      <div className="log-section">
        <h2>Logs:</h2>
        <div className="logs">
          {logs.map((log, idx) => (
            <div key={idx}>{log}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Joystick Component
function Joystick({ onMove }) {
  const [pos, setPos] = React.useState({ x: 0, y: 0 });
  const [dragging, setDragging] = React.useState(false);

  const handleMove = (e) => {
    if (!dragging) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.clientX ?? e.touches?.[0]?.clientX;
    const clientY = e.clientY ?? e.touches?.[0]?.clientY;

    let x = (clientX - rect.left - rect.width / 2) / (rect.width / 2);
    let y = (clientY - rect.top - rect.height / 2) / (rect.height / 2);

    x = Math.max(-1, Math.min(1, x));
    y = Math.max(-1, Math.min(1, y));

    y = -y; // invert Y so up is positive

    setPos({ x, y });
    onMove(x, y);
  };

  const handleStart = (e) => {
    e.preventDefault();
    setDragging(true);
    handleMove(e);
  };

  const handleEnd = (e) => {
    e.preventDefault();
    setDragging(false);
    setPos({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      className="joystick-base"
      style={{
        width: "150px",
        height: "150px",
        background: "#333",
        borderRadius: "50%",
        position: "relative",
        touchAction: "none",
      }}
      onMouseDown={handleStart}
      onMouseMove={handleMove}
      onMouseUp={handleEnd}
      onMouseLeave={handleEnd}
      onTouchStart={handleStart}
      onTouchMove={handleMove}
      onTouchEnd={handleEnd}
    >
      <div
        className="joystick-stick"
        style={{
          width: "50px",
          height: "50px",
          background: "#777",
          borderRadius: "50%",
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: `translate(${pos.x * 50}px, ${pos.y * 50}px) translate(-50%, -50%)`,
          transition: dragging ? "none" : "transform 0.1s ease",
        }}
      ></div>
    </div>
  );
}
