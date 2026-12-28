'use client';

import { usePart, usePrimitive, type PrimitiveHandle } from '@ui-sdk/react/primitive';
import * as React from 'react';

type AnyPrimitive = Parameters<typeof usePrimitive>[0];
type AnyHandle = PrimitiveHandle<AnyPrimitive>;

function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>): React.RefCallback<T> {
  return (value) => {
    const cleanups = refs.map((ref) => {
      if (typeof ref === 'function') return ref(value);
      if (ref) (ref as React.RefObject<T | null>).current = value;
      return undefined;
    });
    return () => {
      cleanups.forEach((cleanup, index) => {
        if (typeof cleanup === 'function') cleanup();
        else {
          const ref = refs[index];
          if (typeof ref === 'function') ref(null);
          else if (ref) (ref as React.RefObject<T | null>).current = null;
        }
      });
    };
  };
}

function useAgentHandle<P extends AnyPrimitive>(primitive: P, options: Parameters<typeof usePrimitive<P>>[1]) {
  return usePrimitive(primitive, options) as unknown as AnyHandle;
}

interface AgentPartProps {
  handle: AnyHandle | undefined;
  slot: string;
  children: (ref: React.Ref<HTMLElement> | undefined) => React.ReactElement;
}

// Binds one slot of an invisible ui-sdk primitive to an element base-ui already renders,
// so the ui-sdk agent bridge can list it and call its actions. Only the ref reaches the
// element: the primitive's own attributes would fight base-ui's.
function AgentPart({ handle, slot, children }: AgentPartProps) {
  if (!handle) return children(undefined);
  return <BoundAgentPart handle={handle} slot={slot}>{children}</BoundAgentPart>;
}

function BoundAgentPart({ handle, slot, children }: AgentPartProps & { handle: AnyHandle }) {
  return usePart(handle, slot as never, {} as never, {
    render: (props: { ref?: React.Ref<HTMLElement> }) => children(props.ref),
  } as never);
}

interface AgentShadowProps<P extends AnyPrimitive> {
  primitive: P;
  options: Parameters<typeof usePrimitive<P>>[1];
  children: (ref: React.Ref<HTMLElement> | undefined) => React.ReactElement;
}

function AgentShadow<P extends AnyPrimitive>({ primitive, options, children }: AgentShadowProps<P>) {
  const handle = useAgentHandle(primitive, options);
  return (
    <AgentPart handle={handle} slot="root">
      {children}
    </AgentPart>
  );
}

export { AgentPart, AgentShadow, mergeRefs, useAgentHandle };
