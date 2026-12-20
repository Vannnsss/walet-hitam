"use client";

import { useState } from "react";

export function HeroEmblem({ name }: { name: string }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx, y: ny });
  }

  function handleLeave() {
    setTilt({ x: 0, y: 0 });
  }

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className="animate-fade-up relative flex min-h-[340px] items-center justify-center py-6 sm:min-h-[440px]"
      style={{ animationDelay: "160ms", perspective: "900px" }}
    >
      {/* Ambient radial glow following cursor subtly */}
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute h-72 w-72 rounded-full bg-gradient-to-tr from-red-600/35 via-amber-400/25 to-transparent blur-[90px] transition-transform duration-300 ease-out sm:h-[26rem] sm:w-[26rem]"
        style={{
          transform: `translate3d(${tilt.x * -36}px, ${tilt.y * -36}px, 0)`,
        }}
      />

      {/* Outer orbital dashed ring — deepest parallax layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${tilt.x * -18}px, ${tilt.y * -18}px, 0) rotateX(${tilt.y * -14}deg) rotateY(${tilt.x * 14}deg)`,
        }}
      >
        <div className="animate-spin-slow h-[320px] w-[320px] rounded-full border border-dashed border-amber-400/30 sm:h-[420px] sm:w-[420px]">
          <span className="absolute right-8 top-6 h-1.5 w-1.5 rounded-full bg-amber-300/80 shadow-[0_0_10px_#fcd34d]" />
        </div>
      </div>

      {/* Inner orbital ring with glowing satellites */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${tilt.x * 14}px, ${tilt.y * 14}px, 0) rotateX(${tilt.y * -18}deg) rotateY(${tilt.x * 18}deg)`,
        }}
      >
        <div className="animate-spin-reverse h-[275px] w-[275px] rounded-full border border-white/15 sm:h-[355px] sm:w-[355px]">
          <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-amber-400 shadow-[0_0_14px_#fbbf24]" />
          <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-red-500 shadow-[0_0_12px_#ef4444]" />
          <span className="absolute left-0 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow-[0_0_8px_#fff]" />
        </div>
      </div>

      {/* Free-floating 3D interactive emblem */}
      <div
        className="relative transition-transform duration-200 ease-out"
        style={{
          transform: `translate3d(${tilt.x * 26}px, ${tilt.y * 26}px, 40px) rotateX(${tilt.y * -22}deg) rotateY(${tilt.x * 22}deg)`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/inibaru.png"
          alt={`Logo ${name}`}
          className="animate-emblem-drift h-60 w-60 select-none object-contain drop-shadow-[0_24px_65px_rgba(245,158,11,0.3)] sm:h-80 sm:w-80"
        />
      </div>
    </div>
  );
}
