"use client";
import React, { useEffect, useRef, useState } from 'react';
import { Camera } from '@mediapipe/camera_utils';
import { Hands, Results } from '@mediapipe/hands';

const COLORS = [
  { name: 'cyan', hex: '#00f0ff' },
  { name: 'magenta', hex: '#ff0055' },
  { name: 'yellow', hex: '#ffea00' },
  { name: 'green', hex: '#00ff66' },
  { name: 'white', hex: '#ffffff' }
];

export default function AirCanvas() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [activeColor, setActiveColor] = useState(COLORS[0].hex);
  const activeColorRef = useRef(COLORS[0].hex);
  
  const [isReady, setIsReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  
  // Drawing state refs to avoid re-renders
  const lastPointRef = useRef<{x: number, y: number} | null>(null);
  const drawingLayerRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    activeColorRef.current = activeColor;
  }, [activeColor]);

  useEffect(() => {
    // Create an offscreen canvas to hold the persistent drawing
    drawingLayerRef.current = document.createElement('canvas');
    let camera: Camera | null = null;
    
    const initMediaPipe = async () => {
      const videoElement = videoRef.current;
      const canvasElement = canvasRef.current;
      if (!videoElement || !canvasElement || !drawingLayerRef.current) return;

      const hands = new Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.7
      });

      hands.onResults((results: Results) => {
        const ctx = canvasElement.getContext('2d');
        const drawCtx = drawingLayerRef.current!.getContext('2d');
        if (!ctx || !drawCtx) return;

        // Resize drawing layer if mismatch
        if (drawingLayerRef.current!.width !== canvasElement.width && canvasElement.width > 0) {
          drawingLayerRef.current!.width = canvasElement.width;
          drawingLayerRef.current!.height = canvasElement.height;
        }

        ctx.save();
        ctx.clearRect(0, 0, canvasElement.width, canvasElement.height);
        
        // Draw the video frame
        ctx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

        // Draw the persistent drawing layer on top
        if (drawingLayerRef.current!.width > 0) {
           ctx.drawImage(drawingLayerRef.current!, 0, 0);
        }

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
          const landmarks = results.multiHandLandmarks[0];
          
          // Index finger tip is 8, thumb tip is 4.
          const indexTip = landmarks[8];
          const thumbTip = landmarks[4];
          
          const dx = indexTip.x - thumbTip.x;
          const dy = indexTip.y - thumbTip.y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          
          // Draw when thumb and index are apart. 
          const isDrawing = dist > 0.08; 
          
          const x = indexTip.x * canvasElement.width;
          const y = indexTip.y * canvasElement.height;

          // Draw a small circle at the finger tip
          ctx.beginPath();
          ctx.arc(x, y, isDrawing ? 10 : 15, 0, 2 * Math.PI);
          ctx.fillStyle = isDrawing ? activeColorRef.current : 'rgba(255,255,255,0.4)';
          ctx.fill();

          if (isDrawing) {
            if (lastPointRef.current) {
              drawCtx.beginPath();
              drawCtx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
              drawCtx.lineTo(x, y);
              drawCtx.strokeStyle = activeColorRef.current;
              drawCtx.lineWidth = 6;
              drawCtx.lineCap = 'round';
              drawCtx.stroke();
            }
            lastPointRef.current = { x, y };
          } else {
            lastPointRef.current = null;
          }
        } else {
          lastPointRef.current = null;
        }
        ctx.restore();
      });

      camera = new Camera(videoElement, {
        onFrame: async () => {
          if (!isReady) setIsReady(true);
          // Set canvas dimensions to match video stream perfectly
          if (canvasElement.width !== videoElement.videoWidth) {
            canvasElement.width = videoElement.videoWidth;
            canvasElement.height = videoElement.videoHeight;
          }
          await hands.send({ image: videoElement });
        },
        width: 1280,
        height: 720
      });

      camera.start();
    };

    initMediaPipe();

    // Clean up
    return () => {
       if (camera && typeof camera.stop === 'function') {
           camera.stop();
       }
    }
  }, []);

  const clearCanvas = () => {
    if (drawingLayerRef.current) {
      const drawCtx = drawingLayerRef.current.getContext('2d');
      drawCtx?.clearRect(0, 0, drawingLayerRef.current.width, drawingLayerRef.current.height);
    }
  };

  const handleRecordToggle = async () => {
    if (isRecording) {
      // Stop recording
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      // Start recording
      if (!canvasRef.current) return;
      recordedChunksRef.current = [];
      const stream = canvasRef.current.captureStream(30);
      mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: 'video/webm' });
      
      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      mediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const formData = new FormData();
        formData.append('video', blob, 'air-writing.webm');
        
        try {
          const res = await fetch('http://localhost:8000/upload', {
            method: 'POST',
            body: formData
          });
          const data = await res.json();
          alert(`Saved recording to backend: ${data.filename}`);
        } catch (err) {
          console.error("Failed to upload recording, providing local download.", err);
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.style.display = 'none';
          a.href = url;
          a.download = 'air-writing-local.webm';
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
        }
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
    }
  };

  return (
    <div className="canvas-container">
      <div className={`status ${isReady ? 'ready' : ''}`}>
        <div className="status-dot"></div>
        {isReady ? 'Camera Ready' : 'Loading Camera...'}
      </div>
      
      <video ref={videoRef} className="input_video" playsInline></video>
      <canvas ref={canvasRef} className="output_canvas"></canvas>

      <div className="controls">
        {COLORS.map((c) => (
          <button 
            key={c.name}
            className={`color-btn ${(activeColor === c.hex) ? 'active' : ''}`}
            style={{ backgroundColor: c.hex, color: c.hex }}
            onClick={() => setActiveColor(c.hex)}
            title={c.name}
          />
        ))}
        
        <div style={{ width: '1px', height: '30px', background: 'rgba(255,255,255,0.2)', margin: '0 10px' }}></div>
        
        <button className="action-btn" onClick={clearCanvas}>
          Clear
        </button>
        <button className={`action-btn ${isRecording ? 'recording' : ''}`} onClick={handleRecordToggle}>
          {isRecording ? 'Stop Recording' : 'Record'}
        </button>
      </div>
    </div>
  );
}
