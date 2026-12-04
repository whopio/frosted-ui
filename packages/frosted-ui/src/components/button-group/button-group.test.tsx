import { render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import { Theme } from '../../theme';
import { Button } from '../button';
import { IconToggle } from '../icon-toggle';
import * as Select from '../select/select';
import { ToggleGroup } from '../toggle-group';
import { ButtonGroup } from './button-group';

describe('ButtonGroup', () => {
  it('renders a group with orientation', () => {
    render(
      <ButtonGroup orientation="vertical" aria-label="Actions">
        <Button>One</Button>
      </ButtonGroup>,
    );
    const group = screen.getByRole('group', { name: 'Actions' });
    expect(group.hasAttribute('aria-orientation')).toBe(false);
    expect(group.getAttribute('data-orientation')).toBe('vertical');
  });

  it('can be labelled by visible text', () => {
    render(
      <>
        <span id="alignment-label">Alignment</span>
        <ButtonGroup aria-labelledby="alignment-label">
          <Button>Left</Button>
        </ButtonGroup>
      </>,
    );
    expect(screen.getByRole('group', { name: 'Alignment' })).toBeTruthy();
  });

  it('passes size, variant, color and highContrast down to buttons', () => {
    render(
      <ButtonGroup size="3" variant="solid" color="danger" highContrast>
        <Button>One</Button>
      </ButtonGroup>,
    );
    const button = screen.getByRole('button', { name: 'One' });
    expect(button.className).toContain('fui-r-size-3');
    expect(button.className).toContain('fui-variant-solid');
    expect(button.className).toContain('fui-high-contrast');
    expect(button.getAttribute('data-accent-color')).toBe('danger');
  });

  it('lets buttons override group defaults', () => {
    render(
      <ButtonGroup size="3" variant="solid">
        <Button size="1" variant="soft">
          One
        </Button>
      </ButtonGroup>,
    );
    const button = screen.getByRole('button', { name: 'One' });
    expect(button.className).toContain('fui-r-size-1');
    expect(button.className).toContain('fui-variant-soft');
  });

  it('inherits defaults in nested groups', () => {
    render(
      <ButtonGroup size="4" variant="soft">
        <ButtonGroup>
          <Button>One</Button>
        </ButtonGroup>
      </ButtonGroup>,
    );
    const button = screen.getByRole('button', { name: 'One' });
    expect(button.className).toContain('fui-r-size-4');
    expect(button.className).toContain('fui-variant-soft');
  });

  it('does not leak group defaults through a nested Theme', () => {
    render(
      <Theme>
        <ButtonGroup size="4" variant="solid">
          <Theme>
            <Button>One</Button>
          </Theme>
        </ButtonGroup>
      </Theme>,
    );
    const button = screen.getByRole('button', { name: 'One' });
    expect(button.className).toContain('fui-r-size-2');
    expect(button.className).toContain('fui-variant-surface');
  });

  it('passes size to Select and falls back to the default trigger variant when unsupported', () => {
    render(
      <ButtonGroup size="3" variant="solid">
        <Select.Root defaultValue="a">
          <Select.Trigger aria-label="Pick" />
        </Select.Root>
      </ButtonGroup>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Pick' });
    expect(trigger.className).toContain('fui-r-size-3');
    expect(trigger.className).toContain('fui-variant-surface');
  });

  it('passes shape to buttons, toggles and Select triggers, and lets items override it', () => {
    render(
      <ButtonGroup shape="round">
        <Button>One</Button>
        <Button shape="rect">Two</Button>
        <ToggleGroup aria-label="Formatting">
          <IconToggle value="bold" aria-label="Bold" />
        </ToggleGroup>
        <Select.Root defaultValue="a">
          <Select.Trigger aria-label="Pick" />
        </Select.Root>
      </ButtonGroup>,
    );
    expect(screen.getByRole('button', { name: 'One' }).className).toContain('fui-shape-round');
    expect(screen.getByRole('button', { name: 'Two' }).className).toContain('fui-shape-rect');
    expect(screen.getByRole('button', { name: 'Bold' }).className).toContain('fui-shape-round');
    expect(screen.getByRole('combobox', { name: 'Pick' }).className).toContain('fui-shape-round');
  });

  it('defaults to the rect shape', () => {
    render(<Button>One</Button>);
    expect(screen.getByRole('button', { name: 'One' }).className).toContain('fui-shape-rect');
  });
});
