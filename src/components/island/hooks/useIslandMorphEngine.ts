import { useEffect, useLayoutEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AppearancePreferences, PluginId } from "../../../types/plugins";
import {
  buildNotchSCurveGeometry,
  interpolateNotchFootInset,
  interpolateNotchWingWidth,
} from "../../../utils/notchGeometry";
import { isNativeAcrylicOpacityActive } from "../../../utils/themeSkins";
import { BOTTOM_RADIUS, COLLAPSED_HEIGHT, ULTRA_COMPACT_HEIGHT } from "../constants";
import type { NotchBackdropDomGeom, NotchBackdropDomHandle } from "../NotchBackdropSvg";

export interface LastSentBackdropState {
  x: number;
  width: number;
  height: number;
  ear: number;
  bot: number;
  opacity: number;
  visible: boolean;
}

interface UseIslandMorphEngineParams {
  notchRef: RefObject<HTMLDivElement | null>;
  backdropDomRef: RefObject<NotchBackdropDomHandle | null>;
  expandedClipRef: RefObject<HTMLDivElement | null>;
  activeEarRRef: RefObject<number>;
  lastLiveGeomRef: RefObject<NotchBackdropDomGeom | null>;
  isAnimatingGeomRef: RefObject<boolean>;
  didHideBackdropForMotionRef: RefObject<boolean>;
  blurSettledFramesRef: RefObject<number>;
  wheelSqueezeActiveRef: RefObject<boolean>;
  syncLiveFrameRef: RefObject<((forceCommitState?: boolean) => boolean) | null>;
  appearancePrefs: AppearancePreferences;
  activePlugin: PluginId | null;
  targetWidth: number;
  targetHeight: number;
  viewportWidth: number;
  isCollapsingToUltra: boolean;
  isEnteringFromUltra: boolean;
  expandedTopOffsetPx?: number;
  onSyncFrame?: () => void;
  setViewportWidth: Dispatch<SetStateAction<number>>;
  setLiveHeight: Dispatch<SetStateAction<number>>;
  setLiveWidth: Dispatch<SetStateAction<number>>;
}

interface UseIslandMorphEngineResult {
  lastSentBackdropRef: RefObject<LastSentBackdropState>;
  nativeAcrylicVisible: boolean;
  currentFillOpacity: number;
}

export function useIslandMorphEngine({
  notchRef,
  backdropDomRef,
  expandedClipRef,
  activeEarRRef,
  lastLiveGeomRef,
  isAnimatingGeomRef,
  didHideBackdropForMotionRef,
  blurSettledFramesRef,
  wheelSqueezeActiveRef,
  syncLiveFrameRef,
  appearancePrefs,
  activePlugin,
  targetWidth,
  targetHeight,
  viewportWidth,
  isCollapsingToUltra,
  isEnteringFromUltra,
  expandedTopOffsetPx = COLLAPSED_HEIGHT,
  onSyncFrame,
  setViewportWidth,
  setLiveHeight,
  setLiveWidth,
}: UseIslandMorphEngineParams): UseIslandMorphEngineResult {
  const lastSentBoundsRef = useRef<{
    x: number;
    width: number;
    height: number;
  }>({ x: -1, width: -1, height: -1 });
  const onSyncFrameRef = useRef<(() => void) | undefined>(onSyncFrame);
  onSyncFrameRef.current = onSyncFrame;
  const expandedTopOffsetRef = useRef<number>(expandedTopOffsetPx);
  expandedTopOffsetRef.current = expandedTopOffsetPx;
  const lastSentBackdropRef = useRef<LastSentBackdropState>({
    x: -1,
    width: -1,
    height: -1,
    ear: -1,
    bot: -1,
    opacity: -1,
    visible: false,
  });
  const nativeAcrylicVisible = Boolean(
    (appearancePrefs.nativeAcrylic ?? true) &&
      isNativeAcrylicOpacityActive(appearancePrefs.barOpacity)
  );
  const currentFillOpacity = Math.min(
    1,
    Math.max(
      0,
      Number.isFinite(appearancePrefs.barOpacity)
        ? Math.round(appearancePrefs.barOpacity) / 100
        : 1
    )
  );

  syncLiveFrameRef.current = (forceCommitState = false): boolean => {
    const el = notchRef.current;
    if (!el) return true;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0 || rect.width <= 0) return false;

    const minH =
      isCollapsingToUltra || isEnteringFromUltra || rect.height < COLLAPSED_HEIGHT
        ? ULTRA_COMPACT_HEIGHT
        : COLLAPSED_HEIGHT;
    const roundedH = Math.round(rect.height);
    const roundedInnerW = Math.round(rect.width);
    const safeLiveW = Math.max(74, roundedInnerW);
    const safeLiveH = Math.max(minH, roundedH);
    const curEarR = interpolateNotchWingWidth(safeLiveH);
    const curFootInset = interpolateNotchFootInset(safeLiveH);
    const geomNow = buildNotchSCurveGeometry(
      safeLiveW,
      safeLiveH,
      curEarR,
      BOTTOM_RADIUS,
      curFootInset
    );
    const curBotR = safeLiveH > COLLAPSED_HEIGHT ? BOTTOM_RADIUS : 0;

    // Aggiornamento sincrono diretto dei nodi DOM nello stesso frame (0 lag dietro motion.div)
    const domGeom: NotchBackdropDomGeom = {
      svgW: geomNow.svgW,
      svgH: safeLiveH,
      safeW: safeLiveW,
      activeEarR: curEarR,
      activeBotR: geomNow.activeBottomRadius,
      fillPath: geomNow.fillPath,
      strokePath: geomNow.strokePath,
      innerRimPath: geomNow.innerRimPath,
    };
    activeEarRRef.current = curEarR;
    lastLiveGeomRef.current = domGeom;
    backdropDomRef.current?.applyGeometry(domGeom);
    if (expandedClipRef.current) {
      expandedClipRef.current.style.maxHeight = `${Math.max(
        0,
        roundedH - expandedTopOffsetRef.current
      )}px`;
    }

    const nextW = Math.round(roundedInnerW + curEarR * 2);
    const nextX = Math.round(rect.left + rect.width / 2 - nextW / 2);
    const prevB = lastSentBoundsRef.current;

    if (
      Math.abs(prevB.x - nextX) >= 1 ||
      Math.abs(prevB.width - nextW) >= 1 ||
      Math.abs(prevB.height - roundedH) >= 1
    ) {
      lastSentBoundsRef.current = {
        x: nextX,
        width: nextW,
        height: roundedH,
      };
      invoke("update_interactive_bounds", {
        rect: {
          x: nextX,
          y: 0,
          width: nextW,
          height: roundedH,
        },
      }).catch(() => {});
    }

    const settled =
      Math.abs(rect.height - targetHeight) < 0.5 &&
      Math.abs(rect.width - targetWidth) < 0.5;
    const nearSettled =
      Math.abs(rect.height - targetHeight) <= 1.5 &&
      Math.abs(rect.width - targetWidth) <= 1.5 &&
      !wheelSqueezeActiveRef.current;
    isAnimatingGeomRef.current = !settled;

    if (nearSettled) {
      blurSettledFramesRef.current = Math.min(12, blurSettledFramesRef.current + 1);
    } else {
      blurSettledFramesRef.current = 0;
    }

    const prevA = lastSentBackdropRef.current;
    if (!nativeAcrylicVisible || !nearSettled) {
      // Sospende la sfocatura nativa durante l'animazione (zero IPC/SetPath per-frame, zero GPU spike)
      if (prevA.visible) {
        if (nativeAcrylicVisible) {
          didHideBackdropForMotionRef.current = true;
        } else {
          didHideBackdropForMotionRef.current = false;
        }
        lastSentBackdropRef.current = {
          ...prevA,
          visible: false,
        };
        invoke("update_notch_backdrop_geometry", {
          geom: {
            x: nextX,
            y: 0,
            width: nextW,
            height: roundedH,
            earRadius: curEarR,
            bottomRadius: curBotR,
            opacity: 0,
            fadeIn: false,
            visible: false,
          },
        }).catch(() => {});
      }
    } else {
      const finalH = Math.max(minH, Math.round(targetHeight));
      const finalInnerW = Math.max(74, Math.round(targetWidth));
      const finalEarR = interpolateNotchWingWidth(finalH);
      const finalBotR = finalH > COLLAPSED_HEIGHT ? BOTTOM_RADIUS : 0;
      const finalW = Math.round(finalInnerW + finalEarR * 2);
      const finalX = Math.round(rect.left + rect.width / 2 - finalW / 2);

      const readyToShow =
        prevA.visible ||
        !appearancePrefs.animationsEnabled ||
        forceCommitState ||
        blurSettledFramesRef.current >= 2;
      const changed =
        !prevA.visible ||
        Math.abs(prevA.x - finalX) >= 1 ||
        Math.abs(prevA.width - finalW) >= 1 ||
        Math.abs(prevA.height - finalH) >= 1 ||
        Math.abs(prevA.ear - finalEarR) >= 0.5 ||
        Math.abs(prevA.bot - finalBotR) >= 0.5 ||
        Math.abs(prevA.opacity - currentFillOpacity) >= 0.01;

      if (readyToShow && changed) {
        const shouldFadeIn =
          !prevA.visible &&
          appearancePrefs.animationsEnabled &&
          didHideBackdropForMotionRef.current;
        didHideBackdropForMotionRef.current = false;
        lastSentBackdropRef.current = {
          x: finalX,
          width: finalW,
          height: finalH,
          ear: finalEarR,
          bot: finalBotR,
          opacity: currentFillOpacity,
          visible: true,
        };
        invoke("update_notch_backdrop_geometry", {
          geom: {
            x: finalX,
            y: 0,
            width: finalW,
            height: finalH,
            earRadius: finalEarR,
            bottomRadius: finalBotR,
            opacity: currentFillOpacity,
            fadeIn: shouldFadeIn,
            visible: true,
          },
        }).catch(() => {});
      }
    }

    onSyncFrameRef.current?.();

    if (settled || forceCommitState) {
      setLiveHeight((prev) =>
        Math.abs(prev - roundedH) >= 1 ? roundedH : prev
      );
      setLiveWidth((prev) =>
        Math.abs(prev - roundedInnerW) >= 1 ? roundedInnerW : prev
      );
    }

    return settled;
  };

  // Se React ri-renderizza mentre motion.div sta animando, ripristina subito i path correnti prima del paint
  useLayoutEffect(() => {
    if (!isAnimatingGeomRef.current || !lastLiveGeomRef.current) return;
    backdropDomRef.current?.applyGeometry(lastLiveGeomRef.current);
    if (expandedClipRef.current) {
      expandedClipRef.current.style.maxHeight = `${Math.max(
        0,
        lastLiveGeomRef.current.svgH - expandedTopOffsetRef.current
      )}px`;
    }
  });

  useEffect(() => {
    let rafId = 0;
    let cancelled = false;
    let framesAtTarget = 0;
    isAnimatingGeomRef.current = true;

    const syncGeometry = () => {
      if (cancelled) return;
      const vwNow = window.innerWidth;
      if (vwNow > 0) {
        setViewportWidth((prev) => (Math.abs(prev - vwNow) > 0.5 ? vwNow : prev));
      }
      const settled = syncLiveFrameRef.current?.(false) ?? false;
      if (settled) {
        framesAtTarget += 1;
      } else {
        framesAtTarget = 0;
      }

      // Ferma il loop rAF una volta raggiunta la quota finale a riposo
      if (framesAtTarget < 12) {
        rafId = window.requestAnimationFrame(syncGeometry);
      } else {
        isAnimatingGeomRef.current = false;
        syncLiveFrameRef.current?.(true);
      }
    };

    const handleResize = () => {
      framesAtTarget = 0;
      isAnimatingGeomRef.current = true;
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(syncGeometry);
    };

    rafId = window.requestAnimationFrame(syncGeometry);
    window.addEventListener("resize", handleResize);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, [
    targetWidth,
    targetHeight,
    activePlugin,
    nativeAcrylicVisible,
    currentFillOpacity,
    viewportWidth,
    appearancePrefs.barZoom,
    appearancePrefs.barZoomAuto,
    expandedTopOffsetPx,
    isAnimatingGeomRef,
    setViewportWidth,
    syncLiveFrameRef,
  ]);

  return { lastSentBackdropRef, nativeAcrylicVisible, currentFillOpacity };
}
