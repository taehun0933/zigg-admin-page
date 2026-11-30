"use client";

import React, { useEffect, useState } from "react";
import sh from "./showcase.module.css";

// 강사 로그인 옆 소개 — 강사 스튜디오의 실제 흐름 4단계를 한 프레임 안에서 차례로 보여준다.
//   1 클래스 열기(관리자 승인 후 앱 노출) → 2 수강생 목록(수강생 × 주차 제출 현황) → 3 재생 시점 피드백 + 앱 알림
// 실제 순서가 있는 흐름이라 번호를 붙였다. 탭 아래 진행바 = 다음 단계까지 남은 시간.

const STEPS = [
  { label: "클래스 열기", ms: 6000, desc: "클래스를 신청하면 관리자 승인 후 ZIGG 앱에 노출돼요." },
  { label: "수강생 목록", ms: 7000, desc: "수강생별로 몇 주차 과제를 냈는지, 피드백이 남았는지 한눈에 봐요." },
  { label: "피드백", ms: 12000, desc: "영상의 그 장면에 코멘트를 남기면 수강생에게 앱 알림이 가요." },
];

export default function FeedbackShowcase() {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAuto(false);
  }, []);

  useEffect(() => {
    if (!auto) return;
    const t = window.setTimeout(() => setStep((s) => (s + 1) % STEPS.length), STEPS[step].ms);
    return () => window.clearTimeout(t);
  }, [step, auto]);

  return (
    <section className={sh.showcase} aria-labelledby="trainer-showcase-title">
      <h2 id="trainer-showcase-title" className={sh.title}>
        클래스를 열고 피드백까지
        <br />
        한 곳에서 운영해요
      </h2>

      <div className={sh.steps} role="tablist" aria-label="강사 스튜디오 기능">
        {STEPS.map((s, i) => (
          <button
            key={s.label}
            type="button"
            role="tab"
            aria-selected={i === step}
            className={`${sh.step} ${i === step ? sh.stepOn : ""}`}
            onClick={() => {
              setStep(i);
              setAuto(false); // 직접 고르면 자동 넘김 멈춤
            }}
          >
            <span className={sh.num}>{i + 1}</span>
            {s.label}
            {i === step && auto && (
              <span key={step} className={sh.progress} style={{ animationDuration: `${s.ms}ms` }} />
            )}
          </button>
        ))}
      </div>

      <div className={sh.player} role="tabpanel" aria-label={STEPS[step].label}>
        <div key={step} className={sh.scene}>
          {step === 0 && <ClassScene />}
          {step === 1 && <StudentsScene />}
          {step === 2 && <FeedbackScene />}
        </div>
      </div>

      <p className={sh.caption} aria-live="polite">
        {STEPS[step].desc}
      </p>
    </section>
  );
}

/* ---------- 1. 클래스 열기 ---------- */
function ClassScene() {
  return (
    <div className={sh.classScene} aria-hidden="true">
      <img className={sh.backdrop} src="/auth/rehearsal/03.jpg" alt="" />
      <div className={sh.classCard}>
        <img className={sh.classThumb} src="/auth/rehearsal/07.jpg" alt="" />
        <div className={sh.classBody}>
          <div className={sh.classHead}>
            <b>힙합 코레오 기초반</b>
            <span className={sh.status}>
              <span className={sh.statusWait}>승인 대기</span>
              <span className={sh.statusLive}>운영 중</span>
            </span>
          </div>
          <dl className={sh.facts}>
            <div>
              <dt>장르</dt>
              <dd>힙합</dd>
            </div>
            <div>
              <dt>난이도</dt>
              <dd>입문</dd>
            </div>
            <div>
              <dt>모집 인원</dt>
              <dd>8명</dd>
            </div>
            <div>
              <dt>운영 방식</dt>
              <dd>시즌제 4주</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

/* ---------- 2. 수강생 목록 — 수강생 × 주차 제출 현황 ---------- */
type Cell = number | "wait" | null; // 숫자 = 남긴 피드백 수, wait = 제출·피드백 대기, null = 미제출
const ROWS: { name: string; since: string; cells: Cell[] }[] = [
  { name: "지우", since: "11.03 등록", cells: [2, 1, "wait", null] },
  { name: "민준", since: "11.03 등록", cells: [1, 2, 1, null] },
  { name: "서연", since: "11.05 등록", cells: [3, "wait", null, null] },
  { name: "하린", since: "11.10 등록", cells: [1, 1, "wait", null] },
];
function StudentsScene() {
  return (
    <div className={sh.listScene} aria-hidden="true">
      <div className={sh.gridTop}>
        <b>힙합 코레오 기초반</b>
        <span>수강생 4명</span>
      </div>
      <div className={sh.grid}>
        <span className={sh.gridHead}>수강생</span>
        {[1, 2, 3, 4].map((w) => (
          <span key={w} className={sh.gridHead}>
            {w}주차
          </span>
        ))}
        {ROWS.map((r, ri) => (
          <React.Fragment key={r.name}>
            <span className={sh.gridName}>
              <b>{r.name}</b>
              <small>{r.since}</small>
            </span>
            {r.cells.map((c, ci) => (
              <span
                key={ci}
                className={[
                  sh.cell,
                  c === "wait" ? sh.cellWait : c === null ? sh.cellNone : sh.cellDone,
                  ri === 0 && ci === 2 ? sh.cellFocus : "",
                ].join(" ")}
              >
                {c === "wait" ? "대기" : c === null ? "" : `피드백 ${c}`}
              </span>
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

/* ---------- 3. 재생 시점 피드백 + 앱 알림 ---------- */
// at = 영상 시점, pos = 재생바 위치(%) — 1:04 기준. 노란 마커 = 연습실 바닥 스파이크 테이프
const COMMENTS = [
  { at: "0:12", pos: 19, text: "팔 라인을 끝까지 더 길게 뻗어볼까요?" },
  { at: "0:27", pos: 42, text: "여기서 반 박자 빨라졌어요. 7, 8 카운트 다시 맞춰봐요." },
  { at: "0:48", pos: 75, text: "마무리 포즈 좋아요. 시선 처리까지 이 느낌 그대로!" },
];
function FeedbackScene() {
  return (
    <div className={sh.videoScene} aria-hidden="true">
      <img className={sh.frame} src="/auth/rehearsal/04.jpg" alt="" />
      <div className={sh.frameShade} />

      <div className={sh.meta}>
        <span className={sh.week}>3주차 과제</span>
        <span className={sh.who}>지우님이 제출한 영상</span>
      </div>

      {/* 마지막에 수강생 폰으로 가는 앱 알림 */}
      <div className={sh.push}>
        <img src="/auth/zigg-icon.webp" alt="" />
        <div>
          <b>ZIGG</b>
          <p>강사님이 3주차 과제에 피드백 3개를 남겼어요.</p>
        </div>
      </div>

      <div className={sh.comments}>
        {COMMENTS.map((c, i) => (
          <div
            key={c.at}
            className={`${sh.bubble} ${sh[`b${i + 1}`]}`}
            style={{ "--pos": `${c.pos}%` } as React.CSSProperties}
          >
            <span className={sh.code}>{c.at}</span>
            <p>{c.text}</p>
          </div>
        ))}
      </div>

      <div className={sh.bar}>
        <div className={sh.track}>
          <div className={sh.fill} />
          {COMMENTS.map((c, i) => (
            <i key={c.at} className={`${sh.tape} ${sh[`t${i + 1}`]}`} style={{ left: `${c.pos}%` }} />
          ))}
        </div>
        <span className={sh.time}>1:04</span>
      </div>
    </div>
  );
}
