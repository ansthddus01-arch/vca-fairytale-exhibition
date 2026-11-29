"use client";

// GSAP 플러그인 등록은 여기서 한 번만. 컴포넌트에서는 이 모듈에서 import 한다.
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, CustomEase, Flip);
  // 반클리프 톤의 부드러운 기본 이징
  CustomEase.create("vca", "0.65, 0, 0.35, 1");
  gsap.defaults({ ease: "vca", duration: 1 });
}

export { gsap, ScrollTrigger, SplitText, CustomEase, Flip, useGSAP };
