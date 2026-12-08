import { useEffect, useRef } from "react";

interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isRecording: boolean;
  isPaused: boolean;
}

export function AudioVisualizer({ analyser, isRecording, isPaused }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId = 0;
    const barCount = 44;

    const draw = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      const dataArray = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
      if (analyser && dataArray && isRecording && !isPaused) {
        analyser.getByteFrequencyData(dataArray);
      }

      const barWidth = Math.max(3, (width - (barCount - 1) * 4) / barCount);
      for (let i = 0; i < barCount; i++) {
        let value = 0.08;
        if (dataArray && isRecording && !isPaused) {
          const idx = Math.floor((i / barCount) * (dataArray.length * 0.6));
          value = Math.max(0.08, dataArray[idx] / 255);
        }

        const barHeight = Math.max(4, value * (height - 8));
        const x = i * (barWidth + 4);
        const y = (height - barHeight) / 2;

        const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
        gradient.addColorStop(0, "#a855f7");
        gradient.addColorStop(1, "#3b82f6");

        ctx.fillStyle = isRecording && !isPaused ? gradient : "#1e293b";
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 4);
        ctx.fill();
      }

      animationId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animationId);
  }, [analyser, isRecording, isPaused]);

  return (
    <canvas
      ref={canvasRef}
      width={600}
      height={72}
      className="h-18 w-full rounded-xl bg-[#0b1120]/80 border border-slate-800/80 px-2"
    />
  );
}

