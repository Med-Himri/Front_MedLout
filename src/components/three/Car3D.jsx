"use client";

import { Component, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { hasWebGL } from "./webgl";

// Three.js is loaded only in the browser, after the page is shown, so it
// never slows the first paint or the server render.
const CarScene = dynamic(() => import("./CarScene"), { ssr: false, loading: () => null });

// If the 3D scene fails on a device, the hero simply shows without it.
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.warn("Scène 3D désactivée :", err);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Car3D() {
  const [ok, setOk] = useState(false);
  // Checked after mount: the server has no WebGL, and both renders must match.
  useEffect(() => {
    setOk(hasWebGL());
  }, []);
  if (!ok) return null;
  return (
    <Boundary>
      <CarScene />
    </Boundary>
  );
}
