import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import type { VideoConfig } from "./config";
import { charsTyped, cursorAt, cursorWorld, derive, lineStart, lineY, tokenize } from "./script";

const FAMILY = "JetBrains Mono";

const useFonts = () => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    Promise.all([
      loadFont({ family: FAMILY, url: staticFile("fonts/jetbrains-mono-latin-400-normal.woff2"), weight: "400" }),
      loadFont({ family: FAMILY, url: staticFile("fonts/jetbrains-mono-latin-500-normal.woff2"), weight: "500" }),
      loadFont({ family: FAMILY, url: staticFile("fonts/jetbrains-mono-latin-700-normal.woff2"), weight: "700" }),
      loadFont({ family: FAMILY, url: staticFile("fonts/jetbrains-mono-latin-400-italic.woff2"), weight: "400", style: "italic" }),
    ])
      .then(() => continueRender(handle))
      .catch(() => continueRender(handle));
  }, [handle]);
};

const ease = Easing.bezier(0.65, 0, 0.25, 1);
const clampOpts = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const seg = (t: number, a: number, b: number, e = ease) =>
  interpolate(t, [a, b], [0, 1], { ...clampOpts, easing: e });

type Ctx = ReturnType<typeof makeCtx>;
const makeCtx = (config: VideoConfig) => {
  const d = derive(config);
  return {
    config,
    ...d,
    W: config.geometry.worldW,
    H: config.geometry.worldH,
    GUTTER: config.geometry.gutter,
    TITLE_H: config.geometry.titleH,
    TAB_H: config.geometry.tabH,
    CRUMB_H: config.geometry.crumbH,
    TERM_TOP: config.geometry.termTop,
    STATUS_H: config.geometry.statusH,
    FONT: config.editor.font,
    LH: config.editor.lineHeight,
    LINES: config.lines,
    POPUP: config.popup,
    T: config.timing,
    TOTAL: config.meta.durationInSeconds,
  };
};

// ---------- Camera ----------

const followFocus = (ctx: Ctx, frame: number, fps: number) => {
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let k = 0; k < 26; k++) {
    const f = Math.max(0, frame - k * 3);
    const p = cursorWorld(ctx.config, f / fps);
    const w = Math.pow(0.88, k);
    sx += p.x * w;
    sy += p.y * w;
    sw += w;
  }
  return { x: Math.max(640, sx / sw - 150), y: sy / sw + 110 };
};

const camera = (ctx: Ctx, frame: number, fps: number) => {
  const { config, LINES, T, TERM_TOP, W, H } = ctx;
  const cam = config.camera;
  const t = frame / fps;
  const tCode = Math.min(t, T.terminal);
  const code = followFocus(ctx, Math.round(tCode * fps), fps);

  const intro = seg(t, 0, 2.2, Easing.bezier(0.16, 1, 0.3, 1));
  let pulse = 0;
  for (const l of LINES) {
    const s = lineStart(l);
    if (t >= s && t < s + 0.9) pulse = Math.max(pulse, Math.exp(-(t - s) * 5.5));
  }
  const codeScale = interpolate(intro, [0, 1], [cam.introFrom, cam.introTo]) + cam.linePulse * pulse;

  const popOpen = config.popup?.open ?? Infinity;
  const popAccept = config.popup?.accept ?? Infinity;
  const popBias = seg(t, popOpen - 0.2, popOpen + 0.6) - seg(t, popAccept, popAccept + 0.7);
  code.x += cam.popupBias * popBias;

  const wTerm = seg(t, T.terminal, T.termArrive);
  const wBack = seg(t, T.pullback, T.pullbackEnd, Easing.bezier(0.5, 0, 0.1, 1));

  const termFocus = { x: 530, y: TERM_TOP + 250 };
  const mid = { x: W / 2, y: H / 2 };

  let x = interpolate(wTerm, [0, 1], [code.x, termFocus.x]);
  let y = interpolate(wTerm, [0, 1], [code.y, termFocus.y]);
  let s = interpolate(wTerm, [0, 1], [codeScale, 1.0]);

  x = interpolate(wBack, [0, 1], [x, mid.x]);
  y = interpolate(wBack, [0, 1], [y, mid.y]);
  s = interpolate(wBack, [0, 1], [s, cam.pullbackScale]);

  const drift = cam.drift;
  const rx = (cam.baseTiltX + drift * 2.2 * Math.sin(t * 0.55)) * (1 - wBack) + cam.endTiltX * wBack;
  const ry = (cam.baseTiltY + drift * 4 * Math.sin(t * 0.38 + 1)) * (1 - wBack) + cam.endTiltY * wBack;
  const rz = (cam.baseTiltZ + drift * 1.4 * Math.sin(t * 0.47 + 2)) * (1 - wBack) + cam.endTiltZ * wBack;

  return { x, y, s, rx, ry, rz };
};

// ---------- Pieces ----------

const Cursor: React.FC<{ visible: boolean; lh: number; bloom: string }> = ({ visible, lh, bloom }) => (
  <span style={{ position: "relative", display: "inline-block", width: 0, height: lh, verticalAlign: "top" }}>
    <span
      style={{
        position: "absolute",
        left: -190,
        top: lh / 2 - 190,
        width: 380,
        height: 380,
        borderRadius: 380,
        background: "radial-gradient(circle, rgba(255,174,66,0.34) 0%, rgba(255,174,66,0.12) 38%, rgba(255,174,66,0) 70%)",
        opacity: visible ? 1 : 0,
        pointerEvents: "none",
      }}
    />
    <span
      style={{
        position: "absolute",
        left: -2.5,
        top: (lh - 58) / 2,
        width: 5,
        height: 58,
        borderRadius: 3,
        background: bloom,
        opacity: visible ? 1 : 0,
        boxShadow: `0 0 10px ${bloom}, 0 0 28px rgba(255,174,66,0.75), 0 0 64px rgba(255,174,66,0.5)`,
      }}
    />
  </span>
);

const renderTyped = (ctx: Ctx, text: string, n: number) => {
  const toks = tokenize(text, ctx.config.editor.lang, ctx.config.theme);
  const out: React.ReactNode[] = [];
  let left = n;
  toks.forEach((tk, i) => {
    if (left <= 0) return;
    const part = tk.text.slice(0, left);
    left -= part.length;
    out.push(
      <span
        key={i}
        style={{ color: tk.color, fontStyle: tk.italic ? "italic" : "normal", textShadow: "0 0 22px rgba(255,174,66,0.10)" }}
      >
        {part}
      </span>,
    );
  });
  return out;
};

const Editor: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { config, LINES, POPUP, T, GUTTER, W, LH, FONT, codeTop } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const cur = cursorAt(LINES, t);
  const typingNow = charsTyped(LINES[cur.line], t) !== charsTyped(LINES[cur.line], t - 8 / fps);
  const blinkOn = Math.floor(frame / (0.5 * fps)) % 2 === 0;
  const inTerminal = t >= T.terminal + 0.2;
  const cursorVisible = !inTerminal && (typingNow || blinkOn);

  let activeY = lineY(0, codeTop, LH);
  let prevY = lineY(0, codeTop, LH);
  let ts = 0;
  for (let i = 0; i < LINES.length; i++) {
    if (LINES[i].keys.length && t >= lineStart(LINES[i])) {
      prevY = activeY;
      activeY = lineY(i, codeTop, LH);
      ts = lineStart(LINES[i]);
    }
  }
  const hlY = interpolate(seg(t, ts, ts + 0.14), [0, 1], [prevY, activeY]);
  const hlOpacity = 1 - seg(t, T.terminal, T.terminal + 0.5);

  const P = POPUP;
  const popIn = P ? seg(t, P.open, P.open + 0.18, Easing.bezier(0.16, 1, 0.3, 1)) : 0;
  const popOut = P ? seg(t, P.accept, P.accept + 0.14) : 1;
  const popOpacity = P ? popIn * (1 - popOut) : 0;
  const sel = P ? Math.round(interpolate(t, P.select, [0, P.selectedFinal], clampOpts)) : 0;

  const lineYAt = (i: number) => lineY(i, codeTop, LH);

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: GUTTER - 10,
          right: 0,
          top: hlY,
          height: LH,
          background: "rgba(255,255,255,0.028)",
          borderTop: "1px solid rgba(255,174,66,0.30)",
          borderBottom: "1px solid rgba(255,174,66,0.30)",
          opacity: hlOpacity,
          boxSizing: "border-box",
        }}
      />
      {LINES.map((line, i) => {
        const n = charsTyped(line, t);
        const isCur = i === cur.line;
        const visibleLine = line.keys.length === 0 || t >= lineStart(line);
        const lnActive = isCur && hlOpacity > 0.5;
        return (
          <div key={i} style={{ position: "absolute", left: 0, top: lineYAt(i), height: LH, width: W, display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: GUTTER - 30,
                textAlign: "right",
                fontSize: 36,
                color: lnActive ? "#C8CCD4" : "#3B4252",
                opacity: visibleLine ? 1 : 0.55,
              }}
            >
              {i + 1}
            </div>
            <div style={{ position: "absolute", left: ctx.x0, whiteSpace: "pre", fontSize: FONT, lineHeight: `${LH}px` }}>
              {renderTyped(ctx, line.text, n)}
              {isCur && <Cursor visible={cursorVisible} lh={LH} bloom={config.theme.bloom} />}
            </div>
          </div>
        );
      })}

      {popOpacity > 0.01 && P && (
        <div
          style={{
            position: "absolute",
            left: ctx.x0 + P.col * ctx.cw - 6,
            top: lineYAt(P.line) + LH + 4,
            width: 700,
            opacity: popOpacity,
            translate: `0 ${(1 - popIn) * 10}px`,
            scale: 0.97 + 0.03 * popIn,
            transformOrigin: "0 0",
            background: "#141922",
            border: "1px solid #2A3142",
            borderRadius: 8,
            boxShadow: "0 24px 60px rgba(0,0,0,0.6), 0 0 40px rgba(255,174,66,0.06)",
            fontSize: 34,
            overflow: "hidden",
          }}
        >
          {P.items.map((it, i) => (
            <div
              key={it}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                height: 58,
                padding: "0 18px",
                background: i === sel ? "#1F3A57" : "transparent",
                color: i === sel ? "#FFFFFF" : config.theme.text,
              }}
            >
              <svg width="28" height="28" viewBox="0 0 16 16">
                <path d="M8 1l6 3.4v7.2L8 15 2 11.6V4.4z" fill="none" stroke="#B180D7" strokeWidth="1.4" />
                <path d="M8 8.2L2.4 4.8M8 8.2l5.6-3.4M8 8.2V15" stroke="#B180D7" strokeWidth="1.1" />
              </svg>
              <span style={{ flex: 1 }}>{it}</span>
              <span style={{ fontSize: 26, color: "#5C6370" }}>method</span>
            </div>
          ))}
          <div
            style={{
              padding: "14px 18px",
              fontSize: 25,
              color: "#8A93A6",
              borderTop: "1px solid #2A3142",
              background: "#10151D",
              whiteSpace: "pre",
            }}
          >
            {P.signature}
          </div>
        </div>
      )}
    </>
  );
};

const Terminal: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { config, T, TERM_TOP, W, H, STATUS_H } = ctx;
  const command = config.outro.command;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const n = Math.round(interpolate(t, [T.cmdStart, T.cmdEnd], [0, command.length], clampOpts));
  const showErr = t >= T.error;
  const errIn = seg(t, T.error, T.error + 0.16, Easing.bezier(0.16, 1, 0.3, 1));
  const typing = t >= T.cmdStart && t < T.cmdEnd;
  const blink = Math.floor(frame / (0.5 * fps)) % 2 === 0;
  const termActive = t >= T.terminal + 0.3;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: TERM_TOP,
        width: W,
        height: H - TERM_TOP - STATUS_H,
        background: "#0E1219",
        borderTop: "1px solid #1B2130",
        fontSize: 40,
      }}
    >
      <div style={{ height: 76, display: "flex", alignItems: "center", gap: 44, padding: "0 40px", fontSize: 27, color: "#6B7385", letterSpacing: 2 }}>
        <span style={{ color: "#D7DAE0", borderBottom: "2px solid #61AFEF", paddingBottom: 8 }}>TERMINAL</span>
        <span>PROBLEMS</span>
        <span>OUTPUT</span>
        <span>DEBUG CONSOLE</span>
      </div>
      <div style={{ padding: "26px 40px", lineHeight: "62px", whiteSpace: "pre" }}>
        <div>
          <span style={{ color: "#98C379" }}>~/dumes</span> <span style={{ color: "#56B6C2" }}>❯</span>{" "}
          <span style={{ color: "#E6E9EF" }}>{command.slice(0, termActive ? n : 0)}</span>
          {!showErr && termActive && (
            <span
              style={{
                display: "inline-block",
                width: 22,
                height: 44,
                verticalAlign: "middle",
                background: config.theme.bloom,
                opacity: typing || blink ? 1 : 0,
                boxShadow: "0 0 18px rgba(255,174,66,0.8), 0 0 50px rgba(255,174,66,0.45)",
              }}
            />
          )}
        </div>
        {showErr && (
          <div style={{ opacity: errIn, translate: `0 ${(1 - errIn) * 8}px` }}>
            <div style={{ color: config.theme.error, textShadow: "0 0 26px rgba(255,107,61,0.55)", fontWeight: 700 }}>
              {`✗ Error: ${config.outro.error}`}
            </div>
            <div style={{ color: "#6B7385", fontSize: 32 }}>{config.outro.stack}</div>
          </div>
        )}
      </div>
    </div>
  );
};

const Ide: React.FC<{ ctx: Ctx }> = ({ ctx }) => {
  const { config, GUTTER, TITLE_H, TAB_H, CRUMB_H, TERM_TOP, STATUS_H } = ctx;
  const base = config.editor.fileName.replace(/\.[^.]+$/, "");
  const langLabel = config.editor.lang === "python" ? "Python" : "TypeScript";
  const badge = config.editor.lang === "python" ? "PY" : "TS";
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: config.theme.bg,
        fontFamily: `"${FAMILY}", monospace`,
        color: config.theme.text,
        borderRadius: 28,
        overflow: "hidden",
        border: "1px solid #1B2130",
        boxShadow: "0 0 0 1px rgba(255,255,255,0.02), 0 60px 160px rgba(0,0,0,0.8)",
      }}
    >
      <div style={{ height: TITLE_H, display: "flex", alignItems: "center", padding: "0 30px", background: "#0A0D12", borderBottom: "1px solid #1B2130" }}>
        <div style={{ display: "flex", gap: 16 }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
            <div key={c} style={{ width: 20, height: 20, borderRadius: 20, background: c, opacity: 0.85 }} />
          ))}
        </div>
        <div style={{ flex: 1, textAlign: "center", fontSize: 26, color: "#6B7385" }}>{`${config.editor.fileName} — ${base} — Visual Studio Code`}</div>
        <div style={{ width: 108 }} />
      </div>
      <div style={{ height: TAB_H, background: "#0A0D12", display: "flex", alignItems: "stretch", borderBottom: "1px solid #1B2130" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "0 34px", background: config.theme.bg, borderTop: "3px solid #61AFEF", fontSize: 32, color: "#D7DAE0" }}>
          <span style={{ background: "#3A86C8", color: "#fff", fontSize: 20, fontWeight: 700, padding: "3px 7px", borderRadius: 4 }}>{badge}</span>
          {config.editor.fileName}
          <span style={{ color: "#5C6370", marginLeft: 12, fontSize: 28 }}>×</span>
        </div>
      </div>
      <div style={{ height: CRUMB_H, display: "flex", alignItems: "center", padding: `0 ${GUTTER}px`, fontSize: 25, color: "#5C6370" }}>
        {config.editor.fileName} <span style={{ margin: "0 12px" }}>›</span> <span style={{ color: "#61AFEF" }}>ƒ</span>&nbsp;{base}
      </div>
      <div style={{ position: "absolute", left: GUTTER - 10, top: TITLE_H + TAB_H + CRUMB_H, bottom: ctx.H - TERM_TOP, width: 1, background: "#1B2130" }} />
      <Editor ctx={ctx} />
      <Terminal ctx={ctx} />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: STATUS_H,
          background: "#0A0D12",
          borderTop: "1px solid #1B2130",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 34px",
          fontSize: 24,
          color: "#6B7385",
        }}
      >
        <span>⎇ main</span>
        <span>{`${langLabel}  ·  UTF-8  ·  Spaces: 2`}</span>
      </div>
    </div>
  );
};

// ---------- Root ----------

export const DumesVideo: React.FC<{ config: VideoConfig }> = ({ config }) => {
  useFonts();
  const ctx = makeCtx(config);
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const cam = camera(ctx, frame, fps);
  const t = frame / fps;

  const fadeIn = interpolate(frame, [0, 0.6 * fps], [0, 1], clampOpts);
  const fadeOut = 1 - seg(t, ctx.T.fadeStart, ctx.TOTAL, Easing.linear);

  return (
    <AbsoluteFill style={{ background: config.theme.bg, overflow: "hidden" }}>
      <AbsoluteFill style={{ perspective: 1800, perspectiveOrigin: "50% 50%", opacity: fadeIn * fadeOut }}>
        <div
          style={{
            position: "absolute",
            left: width / 2,
            top: height / 2,
            width: 0,
            height: 0,
            transformStyle: "preserve-3d",
            transform: `rotateX(${cam.rx}deg) rotateY(${cam.ry}deg) rotateZ(${cam.rz}deg) scale(${cam.s})`,
          }}
        >
          <div style={{ position: "absolute", left: -cam.x, top: -cam.y, width: ctx.W, height: ctx.H }}>
            <Ide ctx={ctx} />
          </div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 100%)",
          pointerEvents: "none",
        }}
      />
      {config.audio && (
        <Sequence from={0} durationInFrames={Math.round(ctx.TOTAL * fps)} name="Audio">
          <Audio src={config.audio.src} volume={config.audio.volume} />
        </Sequence>
      )}
      {config.outro.whoosh > 0 && (
        <Sequence from={Math.round(config.outro.whoosh * fps)} durationInFrames={Math.round(1.8 * fps)} name="Whoosh">
          <Audio src={staticFile("whoosh.wav")} volume={0.6} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};