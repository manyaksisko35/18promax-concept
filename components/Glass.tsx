'use client';

import { useEffect, useRef, type ComponentPropsWithoutRef, type ElementType, type ReactNode } from 'react';
import { register, type GlassKind } from '@/lib/registry';

type Props<T extends ElementType> = {
  as?: T;
  kind?: GlassKind;
  over?: boolean;
  className?: string;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'kind' | 'className' | 'children'>;

/** Liquid glass yüzey: şekli HTML'den, kırılması WebGL'den gelir (lib/glass.ts). */
export default function Glass<T extends ElementType = 'div'>({ as, kind = 'panel', over = false, className = '', children, ...rest }: Props<T>) {
  const ref = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current && cv.current ? register({ node: ref.current, canvas: cv.current, kind, over }) : undefined), [kind, over]);
  const Tag: ElementType = as ?? 'div';
  return (
    <Tag ref={ref} className={`glass ${className}`} {...rest}>
      <canvas ref={cv} className="glass-cv" aria-hidden="true" width={1} height={1} />
      {children}
    </Tag>
  );
}
