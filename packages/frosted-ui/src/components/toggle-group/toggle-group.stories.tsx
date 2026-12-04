import type { Meta, StoryObj } from '@storybook/react';

import { AlignCenter16, AlignLeft16, AlignRight16, Bold16, Italic16, Underline16 } from '@frosted-ui/icons';
import React from 'react';
import { Code, IconToggle, Text, Toggle, ToggleGroup, toggleGroupPropDefs } from '..';

const meta = {
  title: 'Controls/ToggleGroup',
  component: ToggleGroup,
  args: {
    orientation: toggleGroupPropDefs.orientation.default,
    size: '2',
    variant: 'surface',
    multiple: false,
    disabled: false,
    loopFocus: true,
  },
  argTypes: {
    orientation: { control: 'inline-radio', options: toggleGroupPropDefs.orientation.values },
    size: { control: 'inline-radio', options: toggleGroupPropDefs.size.values },
    variant: { control: 'select', options: toggleGroupPropDefs.variant.values },
    shape: { control: 'inline-radio', options: toggleGroupPropDefs.shape.values },
    color: { control: 'select', options: toggleGroupPropDefs.color.values },
    highContrast: { control: 'boolean' },
    multiple: { control: 'boolean' },
    disabled: { control: 'boolean' },
    loopFocus: { control: 'boolean' },
  },
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof ToggleGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

const AlignmentToggles = () => (
  <>
    <IconToggle value="left" aria-label="Align left">
      <AlignLeft16 />
    </IconToggle>
    <IconToggle value="center" aria-label="Align center">
      <AlignCenter16 />
    </IconToggle>
    <IconToggle value="right" aria-label="Align right">
      <AlignRight16 />
    </IconToggle>
  </>
);

const FormattingToggles = () => (
  <>
    <IconToggle value="bold" aria-label="Bold">
      <Bold16 />
    </IconToggle>
    <IconToggle value="italic" aria-label="Italic">
      <Italic16 />
    </IconToggle>
    <IconToggle value="underline" aria-label="Underline">
      <Underline16 />
    </IconToggle>
  </>
);

export const Default: Story = {
  render: (args) => (
    <ToggleGroup aria-label="Text alignment" defaultValue={['left']} {...args}>
      <AlignmentToggles />
    </ToggleGroup>
  ),
};

export const Shape: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
      {toggleGroupPropDefs.shape.values.map((shape) => (
        <ToggleGroup key={shape} aria-label="Text alignment" defaultValue={['left']} {...args} shape={shape}>
          <AlignmentToggles />
        </ToggleGroup>
      ))}
    </div>
  ),
};

export const Multiple: Story = {
  args: {
    multiple: true,
  },
  render: (args) => (
    <ToggleGroup aria-label="Text formatting" defaultValue={['bold', 'underline']} {...args}>
      <FormattingToggles />
    </ToggleGroup>
  ),
};

export const Controlled: Story = {
  args: {
    multiple: true,
  },
  render: function Render(args) {
    const [value, setValue] = React.useState<string[]>(['bold']);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-3)' }}>
        <ToggleGroup aria-label="Text formatting" {...args} value={value} onValueChange={setValue}>
          <FormattingToggles />
        </ToggleGroup>
        <Text size="2" color="gray">
          value: <Code>{JSON.stringify(value)}</Code>
        </Text>
      </div>
    );
  },
};

export const Variants: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-4)' }}
    >
      {toggleGroupPropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <ToggleGroup aria-label="Text alignment" defaultValue={['center']} {...args} variant={variant}>
            <AlignmentToggles />
          </ToggleGroup>
          <ToggleGroup aria-label="View" defaultValue={['week']} {...args} variant={variant}>
            <Toggle value="day">Day</Toggle>
            <Toggle value="week">Week</Toggle>
            <Toggle value="month">Month</Toggle>
          </ToggleGroup>
        </React.Fragment>
      ))}
    </div>
  ),
};

export const Vertical: Story = {
  args: {
    orientation: 'vertical',
  },
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {toggleGroupPropDefs.variant.values.map((variant) => (
        <ToggleGroup key={variant} aria-label="Text alignment" defaultValue={['left']} {...args} variant={variant}>
          <AlignmentToggles />
        </ToggleGroup>
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-4)' }}
    >
      {toggleGroupPropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <ToggleGroup aria-label="Text alignment" defaultValue={['center']} {...args} variant={variant} disabled>
            <AlignmentToggles />
          </ToggleGroup>
          <ToggleGroup aria-label="View" defaultValue={['week']} {...args} variant={variant}>
            <Toggle value="day">Day</Toggle>
            <Toggle value="week">Week</Toggle>
            <Toggle value="month" disabled>
              Month
            </Toggle>
          </ToggleGroup>
        </React.Fragment>
      ))}
    </div>
  ),
};
