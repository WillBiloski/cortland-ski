import { useImperativeHandle, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDecay, withTiming } from 'react-native-reanimated';

const MOST = 5;
/** A little larger than the screen is tall, so it can start clear of the buttons with no gap underneath. */
const HOME = 1.12;

export interface ZoomImageRef { reset: () => void }

/**
 * A picture to pinch, drag and double-tap. It opens filling the height, with
 * `start` (from 0 to 1 across) in the middle.
 */
export function ZoomImage({ ref, shape, start = 0.5, pads, ...image }: Omit<ImageProps, 'style' | 'ref'> & {
  ref?: Ref<ZoomImageRef>;
  /** Width over height. */
  shape: number;
  start?: number;
  /** Room taken by buttons over the top and bottom, so the edges can be dragged clear of them. */
  pads: { top: number; bottom: number };
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const { w, h } = box;
  const size = { w: h * shape, h };
  const least = size.w ? Math.min(1, w / size.w) : 1;

  const scale = useSharedValue(HOME);
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  /** How far the picture may move at a given size. */
  const reach = (s: number) => {
    'worklet';
    const ex = Math.max(0, (size.w * s - w) / 2);
    const ey = Math.max(0, (size.h * s - h) / 2);
    return { x: [-ex, ex] as [number, number], y: [-ey - pads.bottom, ey + pads.top] as [number, number] };
  };
  const within = (v: number, [a, b]: [number, number]) => {
    'worklet';
    return Math.min(b, Math.max(a, v));
  };
  const home = (width: number, height: number) => {
    const spare = Math.max(0, (height * shape * HOME - width) / 2);
    return {
      x: Math.min(spare, Math.max(-spare, (0.5 - start) * height * shape * HOME)),
      y: Math.min((height * (HOME - 1)) / 2 + pads.top / 2, (height * (HOME - 1))),
    };
  };

  const pan = usePanGesture({
    averageTouches: true,
    onBegin: () => { 'worklet'; cancelAnimation(x); cancelAnimation(y); },
    onUpdate: e => {
      'worklet';
      const r = reach(scale.get());
      x.set(within(x.get() + e.changeX, r.x));
      y.set(within(y.get() + e.changeY, r.y));
    },
    onDeactivate: e => {
      'worklet';
      const r = reach(scale.get());
      x.set(withDecay({ velocity: e.velocityX, clamp: r.x }));
      y.set(withDecay({ velocity: e.velocityY, clamp: r.y }));
    },
  });

  /** Changes size around a point, which stays under the fingers. */
  const zoom = (to: number, fx: number, fy: number, smooth: boolean) => {
    'worklet';
    const s = Math.min(MOST, Math.max(least, to));
    const k = s / scale.get();
    const r = reach(s);
    const px = fx - w / 2;
    const py = fy - h / 2;
    const nx = within(px - (px - x.get()) * k, r.x);
    const ny = within(py - (py - y.get()) * k, r.y);
    scale.set(smooth ? withTiming(s) : s);
    x.set(smooth ? withTiming(nx) : nx);
    y.set(smooth ? withTiming(ny) : ny);
  };
  const pinch = usePinchGesture({
    onUpdate: e => { 'worklet'; zoom(scale.get() * e.scaleChange, e.focalX, e.focalY, false); },
  });
  const twice = useTapGesture({
    numberOfTaps: 2,
    onActivate: e => { 'worklet'; zoom(scale.get() > 1.6 ? HOME : 2.5, e.x, e.y, true); },
  });
  const gestures = useSimultaneousGestures(pan, pinch, twice);

  useImperativeHandle(ref, () => ({
    reset: () => {
      const to = home(w, h);
      scale.set(withTiming(HOME));
      x.set(withTiming(to.x));
      y.set(withTiming(to.y));
    },
  }));

  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }] }));
  return (
    <GestureHandlerRootView style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={gestures}>
        <View
          collapsable={false}
          onLayout={e => {
            const { width, height } = e.nativeEvent.layout;
            if (width === w && height === h) return;
            setBox({ w: width, h: height });
            const to = home(width, height);
            scale.set(HOME);
            x.set(to.x);
            y.set(to.y);
          }}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
        >
          {h ? (
            <Animated.View style={[{ width: size.w, height: size.h }, moved]}>
              {/* Kept at full size, or it would blur when zoomed in. */}
              <Image {...image} allowDownscaling={false} contentFit="fill" style={StyleSheet.absoluteFill} />
            </Animated.View>
          ) : null}
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}
