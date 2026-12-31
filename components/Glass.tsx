'use client';

import { useEffect, useRef, type ComponentPropsWithoutRef, type ElementType, type ReactNode } from 'react';
import { attachLiquid, canRefract, trackGlass } from '@/lib/liquid';

type Props<T extends ElementType> = {
  as?: T;
  bezel?: number;
  strength?: number;
  blur?: number;
  className?: string;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'className' | 'children'>;

export default function Glass<T extends ElementType = 'div'>({ as, bezel = 26, strength = 34, blur = 5, className = '', children, ...rest }: Props<T>) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const off = trackGlass(node);
    const detach = canRefract() ? attachLiquid(node, { bezel, strength, blur }) : null;
    return () => {
      off();
      detach?.();
    };
  }, [bezel, strength, blur]);
  const Tag: ElementType = as ?? 'div';
  return (
    <Tag ref={ref} className={`glass ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
