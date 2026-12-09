"use client";

import React, { useEffect, useState } from "react";
import sh from "./showcase.module.css";
import ps from "./partnerShowcase.module.css";
import AdminIcon from "@/components/admin/AdminIcon";

function LockIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2.5" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

// 엔터사 로그인 옆 소개 — 파트너 페이지의 실제 흐름 3단계를 한 프레임 안에서 차례로 보여준다.
//   1 오디션 열기(소개 페이지 꾸미기 → 승인 후 앱 공개) → 2 지원자 보기(합격 후보 체크, 연락처 잠금)
//   → 3 오디션 마무리(합격 확정 → 지원자 앱 알림 + 연락처 공개)
// 강사 로그인(FeedbackShowcase)과 같은 틀·톤. 탭 아래 진행바 = 다음 단계까지 남은 시간.

const STEPS = [
  { label: "오디션 열기", ms: 7000, desc: "우리 회사 색으로 오디션 페이지를 꾸미면, 승인 후 ZIGG 앱에 바로 공개돼요." },
  { label: "지원자 보기", ms: 7000, desc: "지원 영상과 프로필을 보고 마음에 드는 지원자를 합격 후보로 골라요." },
  { label: "합격 확정", ms: 9000, desc: "오디션을 마무리하면 합격자에게 앱 알림이 가고, 연락처가 열려요." },
];

export default function PartnerShowcase() {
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
    <section aria-labelledby="partner-showcase-title">
      <h2 id="partner-showcase-title" className={sh.title}>
        오디션을 열고 합격까지
        <br />
        <span className={ps.grad}>한 곳에서 끝내요</span>
      </h2>

      <div className={sh.steps} role="tablist" aria-label="파트너 페이지 기능">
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
          {step === 0 && <OpenScene />}
          {step === 1 && <ApplicantsScene />}
          {step === 2 && <PassScene />}
        </div>
      </div>

      <p className={sh.caption} aria-live="polite">
        {STEPS[step].desc}
      </p>
    </section>
  );
}

/* ---------- 1. 오디션 열기 — 폰 속 오디션 소개 페이지 ---------- */
function OpenScene() {
  return (
    <div className={ps.openScene} aria-hidden="true">
      <img className={sh.backdrop} src="/auth/rehearsal/09.jpg" alt="" />
      <div className={ps.tint} />
      <div className={ps.palette}>
        {["#FF3D7F", "#8A38F5", "#2F8CF0", "#13C2A3"].map((c, i) => (
          <i key={c} style={{ background: c }} className={i === 0 ? ps.swatchOn : undefined} />
        ))}
        <span>브랜드 컬러</span>
      </div>
      <div className={ps.phone}>
        <div className={ps.notch} />
        <div className={ps.screen}>
          <div className={ps.hero}>
            <img src="/auth/rehearsal/06.jpg" alt="" />
            <div className={ps.heroShade} />
            <span className={ps.chip}>STARLIGHT ENT.</span>
            <b>2027 글로벌 신인 개발팀</b>
          </div>
          <div className={ps.block}>
            <small>모집 분야</small>
            <div className={ps.tags}>
              <span>보컬</span>
              <span>댄스</span>
              <span>랩</span>
            </div>
          </div>
          <div className={ps.block}>
            <small>전형 일정</small>
            <ol className={ps.timeline}>
              <li><b>1차</b> 영상 심사 · 12.20</li>
              <li><b>2차</b> 대면 오디션 · 01.10</li>
              <li><b>최종</b> 트레이니 계약</li>
            </ol>
          </div>
          <div className={ps.highlight}>합격자 전원 3개월 트레이닝 지원</div>
        </div>
      </div>
      <div className={ps.review}>
        <span className={ps.reviewWait}>심사 중</span>
        <span className={ps.reviewLive}>앱 공개</span>
      </div>
    </div>
  );
}

/* ---------- 2. 지원자 보기 — 합격 후보 체크, 연락처는 잠금 ---------- */
const APPLICANTS = [
  { name: "서윤", pos: "보컬", age: "19세", img: "/auth/rehearsal/02.jpg", pick: 1 },
  { name: "도현", pos: "댄스", age: "20세", img: "/auth/rehearsal/05.jpg", pick: 0 },
  { name: "하은", pos: "랩", age: "18세", img: "/auth/rehearsal/11.jpg", pick: 2 },
  { name: "지안", pos: "댄스", age: "21세", img: "/auth/rehearsal/13.jpg", pick: 0 },
];
function ApplicantsScene() {
  return (
    <div className={ps.gridScene} aria-hidden="true">
      <div className={ps.gridTop}>
        <b>2027 글로벌 신인 개발팀</b>
        <span>지원자 128명</span>
      </div>
      <div className={ps.cards}>
        {APPLICANTS.map((a) => (
          <div key={a.name} className={`${ps.card} ${a.pick ? ps[`pick${a.pick}`] : ""}`}>
            <img src={a.img} alt="" />
            <div className={ps.cardShade} />
            <span className={ps.play}>
              <AdminIcon name="play" size={12} />
            </span>
            <span className={ps.star}>
              <AdminIcon name="star" size={11} />
              합격 후보
            </span>
            <div className={ps.cardBody}>
              <b>{a.name}</b>
              <small>
                {a.pos} · {a.age}
              </small>
              <span className={ps.lock}>
                <LockIcon />
                합격 확정 후 연락처 공개
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 3. 합격 확정 — 도장 + 연락처 공개 + 지원자 앱 알림 ---------- */
function PassScene() {
  return (
    <div className={ps.passScene} aria-hidden="true">
      <img className={sh.backdrop} src="/auth/rehearsal/14.jpg" alt="" />
      <div className={ps.tint} />
      <div className={ps.push}>
        <img src="/auth/zigg-icon.webp" alt="" />
        <div>
          <b>ZIGG</b>
          <p>축하해요! STARLIGHT ENT. 오디션에 합격했어요.</p>
        </div>
      </div>
      <div className={ps.passRow}>
        {APPLICANTS.filter((a) => a.pick).map((a, i) => (
          <div key={a.name} className={ps.passCard} style={{ animationDelay: `${0.6 + i * 0.35}s` }}>
            <img src={a.img} alt="" />
            <span className={ps.stamp} style={{ animationDelay: `${1.4 + i * 0.35}s` }}>
              합격
            </span>
            <div className={ps.passBody}>
              <b>{a.name}</b>
              <small>{a.pos}</small>
              <span className={ps.contact} style={{ animationDelay: `${2.4 + i * 0.35}s` }}>
                010-••••-{i === 0 ? "2417" : "8036"}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className={ps.sent}>
        <AdminIcon name="gradient_check" size={14} />
        ZIGG 운영팀에 합격자 전달 완료
      </div>
    </div>
  );
}
