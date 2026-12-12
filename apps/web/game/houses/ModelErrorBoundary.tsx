"use client";

import { Component, type ReactNode } from "react";

interface Props {
  fallback: ReactNode;
  onError?: (error: Error) => void;
  children: ReactNode;
}

/** Contains a failed model load so one broken file never breaks the city. */
export class ModelErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.warn("[dreamer-city] model failed to load:", error.message);
    this.props.onError?.(error);
  }

  render() {
    return this.state.error ? this.props.fallback : this.props.children;
  }
}
