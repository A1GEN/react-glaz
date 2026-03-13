import React, { useRef, useEffect, useState } from 'react';
import { FaceMesh } from '@mediapipe/face_mesh';
import { Hands } from '@mediapipe/hands';
import * as cam from '@mediapipe/camera_utils';
import { motion } from 'framer-motion';
import { Eye, Hand, Smile, Activity, ShieldAlert, UserCheck, BrainCircuit } from 'lucide-react';

export default function UltimateBioInterface() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const audioCtx = useRef(null);
  const oscillator = useRef(null);

  const [userDetected, setUserDetected] = useState(false);
  const [facePos, setFacePos] = useState({ x: 0.5, y: 0.5 });
  const [handPos, setHandPos] = useState({ x: 0.5, y: 0.5 });
  const [isSmiling, setIsSmiling] = useState(false);
  const [combatMode, setCombatMode] = useState(false);
  const [gesture, setGesture] = useState('None');

  // --- ИНИЦИАЛИЗАЦИЯ ЗВУКА ---
  const initAudio = () => {
    if (!audioCtx.current) {
      audioCtx.current = new (window.AudioContext || window.webkitAudioContext)();
      oscillator.current = audioCtx.current.createOscillator();
      const gainNode = audioCtx.current.createGain();
      oscillator.current.type = 'sine';
      oscillator.current.frequency.setValueAtTime(220, audioCtx.current.currentTime);
      gainNode.gain.setValueAtTime(0.02, audioCtx.current.currentTime);
      oscillator.current.connect(gainNode);
      gainNode.connect(audioCtx.current.destination);
      oscillator.current.start();
    }
  };

  useEffect(() => {
    // Настройка ЛИЦА
    const faceMesh = new FaceMesh({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
    });
    faceMesh.setOptions({ maxNumFaces: 1, refineLandmarks: true, minDetectionConfidence: 0.5 });

    faceMesh.onResults((results) => {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
        setUserDetected(true);
        const face = results.multiFaceLandmarks[0];
        setFacePos({ x: face[1].x, y: face[1].y });

        // Эмоции (Улыбка)
        const smileDist = Math.hypot(face[61].x - face[291].x, face[61].y - face[291].y);
        setIsSmiling(smileDist > 0.16);

        // Код-маска на лице
        ctx.fillStyle = isSmiling ? '#10b981' : (combatMode ? '#f43f5e' : '#06b6d4');
        ctx.font = '9px monospace';
        face.forEach((pt, i) => {
          if (i % 12 === 0) {
            ctx.fillText(Math.random() > 0.5 ? '1' : '0', pt.x * canvas.width, pt.y * canvas.height);
          }
        });

        // Управление звуком через Y-координату лица
        if (oscillator.current) {
          oscillator.current.frequency.exponentialRampToValueAtTime(
            200 + (1 - face[1].y) * 400, 
            audioCtx.current.currentTime + 0.1
          );
        }
      } else {
        setUserDetected(false);
      }
    });

    // Настройка РУК
    const hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });
    hands.setOptions({ maxNumHands: 1, minDetectionConfidence: 0.5 });

    hands.onResults((results) => {
      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const hand = results.multiHandLandmarks[0];
        setHandPos({ x: hand[8].x, y: hand[8].y });
        
        const isFist = hand[8].y > hand[5].y && hand[12].y > hand[9].y;
        setCombatMode(isFist);
        setGesture(isFist ? 'FIST' : 'OPEN');
      } else {
        setGesture('None');
      }
    });

    // Камера
    if (videoRef.current) {
      const camera = new cam.Camera(videoRef.current, {
        onFrame: async () => {
          await faceMesh.send({ image: videoRef.current });
          await hands.send({ image: videoRef.current });
        },
        width: 1280, height: 720
      });
      camera.start();
    }
  }, [combatMode]);

  const themeColor = combatMode ? 'rose' : (isSmiling ? 'emerald' : 'cyan');
  const themeHex = combatMode ? '#f43f5e' : (isSmiling ? '#10b981' : '#06b6d4');

  return (
    <div className={`min-h-screen bg-[#050505] text-white font-mono overflow-hidden transition-all duration-500 ${combatMode ? 'ring-inset ring-8 ring-rose-900/30' : ''}`} onClick={initAudio}>
      <video ref={videoRef} className="hidden" />
      <canvas ref={canvasRef} className="absolute inset-0 z-10 w-full h-full pointer-events-none opacity-40" width={window.innerWidth} height={window.innerHeight} />

      {/* ШАПКА (АДАПТИВНАЯ) */}
      <div className="fixed top-0 w-full p-4 md:p-8 flex justify-between items-start z-50 bg-gradient-to-b from-black/80 to-transparent backdrop-blur-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[8px] md:text-xs tracking-[0.3em] text-slate-500">
            <BrainCircuit size={14} /> NEURAL_OS_v2.5
          </div>
          <div className={`text-sm md:text-2xl font-black tracking-tighter ${userDetected ? `text-${themeColor}-500` : 'text-rose-600'}`}>
            {userDetected ? <UserCheck className="inline mr-2" size={20}/> : <ShieldAlert className="inline mr-2" size={20}/>}
            {userDetected ? 'SYSTEM_READY' : 'SCANNING...'}
          </div>
        </div>
        
        <div className="text-right text-[8px] md:text-[10px] text-slate-500 uppercase leading-relaxed">
          <div>Gesture: <span className={`text-${themeColor}-400`}>{gesture}</span></div>
          <div>Mode: {combatMode ? 'Combat' : (isSmiling ? 'Social' : 'Standard')}</div>
          {!audioCtx.current && <div className="text-amber-500 animate-pulse mt-1">TAP TO SYNC AUDIO</div>}
        </div>
      </div>

      {/* ОСНОВНОЙ КОНТЕНТ */}
      <motion.main 
        animate={{ filter: userDetected ? 'blur(0px)' : 'blur(40px)', scale: userDetected ? 1 : 0.9 }}
        className="relative min-h-screen flex flex-col items-center justify-center px-6 py-20 z-20"
      >
        {/* ФОНОВАЯ СЕТКА */}
        <div className="absolute inset-0 z-0 opacity-10 pointer-events-none">
          <div className="w-full h-full bg-[radial-gradient(circle_at_center,_#444_1px,_transparent_1px)] bg-[size:30px_30px]" />
        </div>

        <div className="text-center w-full max-w-4xl relative">
          <motion.div 
            animate={{ rotateX: (facePos.y - 0.5) * 40, rotateY: (facePos.x - 0.5) * 40 }}
            className="perspective-1000"
          >
            <h1 className={`text-[16vw] md:text-[12vw] font-black leading-none tracking-tighter transition-colors duration-700 ${combatMode ? 'text-rose-600' : (isSmiling ? 'text-emerald-500' : 'text-white')}`}>
              BIO_<span className="opacity-20">DATA</span>
            </h1>
          </motion.div>
          
          <p className="mt-6 text-[8px] md:text-[12px] tracking-[0.5em] text-slate-500 uppercase px-10">
            Neural Interface Architecture
          </p>
          
          {/* КАРТОЧКИ (1 колонка на мобилках, 3 на ПК) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 pt-12 w-full max-w-3xl mx-auto">
            <StatCard icon={Eye} color={themeColor} title="Face" desc="Tracking perspective" active={userDetected} />
            <StatCard icon={Hand} color={themeColor} title="Hand" desc={`Gestures: ${gesture}`} active={gesture !== 'None'} />
            <StatCard icon={Smile} color={themeColor} title="Mood" desc="Emotion sensors" active={isSmiling} />
          </div>
        </div>

        {/* ПЛАВАЮЩИЙ КУРСОР РУКИ */}
        {userDetected && gesture !== 'None' && (
          <motion.div 
            animate={{ x: (handPos.x - 0.5) * window.innerWidth, y: (handPos.y - 0.5) * window.innerHeight }}
            className={`absolute w-12 h-12 border-2 border-${themeColor}-500 rounded-full flex items-center justify-center z-50 shadow-[0_0_30px_${themeHex}] transition-colors duration-300`}
          >
             <div className={`w-1.5 h-1.5 bg-${themeColor}-400 rounded-full animate-ping`} />
          </motion.div>
        )}
      </motion.main>
    </div>
  );
}

function StatCard({ icon: Icon, color, title, desc, active }) {
  return (
    <div className={`p-6 border rounded-2xl transition-all duration-500 ${active ? `border-${color}-500/50 bg-${color}-950/10` : 'border-white/5 bg-white/5 opacity-40'}`}>
      <Icon className={`mb-3 ${active ? `text-${color}-400` : 'text-slate-600'}`} size={20} />
      <h3 className="text-[10px] md:text-xs font-bold uppercase mb-1 tracking-widest">{title}</h3>
      <p className="text-[8px] text-slate-500 uppercase">{desc}</p>
    </div>
  );
}