"use client";

import { useRef, useState, type ReactNode } from "react";
import { useGame } from "@/stores/gameStore";
import { runtime } from "../runtime";
import { CAMERA_LABEL, cycleCamera, toggleVehicle } from "../actions";
import { runtimeBoost } from "../vehicles/PlayerCar";

/** Touch joystick (bottom-left). Pushing it all the way makes you run. */
export function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef<number | null>(null);
  const R = 52;

  const update = (clientX: number, clientY: number) => {
    const rect = base.current!.getBoundingClientRect();
    let dx = clientX - (rect.left + rect.width / 2);
    let dy = clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    setKnob({ x: dx, y: dy });
    runtime.input.joystick = { x: dx / R, y: -dy / R, active: true };
  };
  const end = () => {
    active.current = null;
    setKnob({ x: 0, y: 0 });
    runtime.input.joystick = { x: 0, y: 0, active: false };
  };

  return (
    <div
      ref={base}
      className="relative h-36 w-36 touch-none rounded-full border-4 border-white/70 bg-white/25 shadow-lg backdrop-blur-[2px]"
      onPointerDown={(e) => {
        active.current = e.pointerId;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (active.current === e.pointerId) update(e.clientX, e.clientY);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      aria-label="Movement joystick"
    >
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 rounded-full bg-white shadow-md"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}

function RoundButton({
  children,
  label,
  onClick,
  onDown,
  onUp,
  active = false,
  big = false,
}: {
  children: ReactNode;
  label: string;
  onClick?: () => void;
  onDown?: () => void;
  onUp?: () => void;
  active?: boolean;
  big?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      onPointerCancel={onUp}
      className={
        "grid touch-none place-items-center rounded-full text-2xl shadow-lg transition active:scale-95 " +
        (big ? "h-[72px] w-[72px] " : "h-14 w-14 ") +
        (active ? "bg-[#ff6a3d] text-white" : "bg-white/95 hover:bg-white")
      }
    >
      {children}
    </button>
  );
}

/** Right-side action buttons (also usable with a mouse). */
export function ActionButtons({ onToast, touch }: { onToast: (m: string) => void; touch: boolean }) {
  const mode = useGame((s) => s.mode);
  const nearCar = useGame((s) => s.nearCar);
  const cameraMode = useGame((s) => s.cameraMode);
  const setPanel = useGame((s) => s.setPanel);
  const [running, setRunning] = useState(false);

  const vehicle = () => {
    const r = toggleVehicle();
    if (r === "moving") onToast("Slow down to get out");
    if (r === "summoned") onToast("Your car is here — tap 🚗 again to get in");
  };

  return (
    <div className="flex flex-col items-end gap-2.5">
      <RoundButton label="Destinations (G)" onClick={() => setPanel("destinations")}>
        🧭
      </RoundButton>
      <RoundButton
        label={CAMERA_LABEL[cameraMode]}
        onClick={() => onToast(CAMERA_LABEL[cycleCamera()])}
        active={cameraMode !== "third"}
      >
        🎥
      </RoundButton>
      {mode === "walk" ? (
        <>
          <RoundButton label={nearCar ? "Get in car (E)" : "Call your car (E)"} onClick={vehicle} active={nearCar} big>
            🚗
          </RoundButton>
          {touch && (
            <div className="flex gap-2.5">
              <RoundButton
                label="Run"
                active={running}
                onClick={() => {
                  const next = !running;
                  setRunning(next);
                  if (next) runtime.input.keys.add("ShiftLeft");
                  else runtime.input.keys.delete("ShiftLeft");
                }}
              >
                🏃
              </RoundButton>
              <RoundButton label="Jump" onClick={() => (runtime.input.jumpQueued = true)} big>
                ⤴️
              </RoundButton>
            </div>
          )}
        </>
      ) : (
        <>
          <RoundButton label="Get out (E)" onClick={vehicle} big>
            🚶
          </RoundButton>
          <div className="flex gap-2.5">
            <RoundButton label="Brake (Space)" onDown={() => (runtimeBoost.brake = true)} onUp={() => (runtimeBoost.brake = false)}>
              🛑
            </RoundButton>
            <RoundButton label="Rocket boost (Shift)" onDown={() => (runtimeBoost.held = true)} onUp={() => (runtimeBoost.held = false)} big>
              🚀
            </RoundButton>
          </div>
        </>
      )}
    </div>
  );
}
