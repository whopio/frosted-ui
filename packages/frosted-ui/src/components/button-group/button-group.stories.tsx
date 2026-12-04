import type { Meta, StoryObj } from '@storybook/react';

import {
  AlignCenter16,
  AlignLeft16,
  AlignRight16,
  ArrowLeft16,
  ArrowRight16,
  Bold16,
  ChevronDown16,
  Copy16,
  Italic16,
  Link16,
  Message16,
  Plus16,
  RotateLeft16,
  Strikethrough16,
  Trash16,
  Underline16,
} from '@frosted-ui/icons';
import React from 'react';
import {
  Button,
  ButtonGroup,
  buttonGroupPropDefs,
  buttonPropDefs,
  DropdownMenu,
  IconButton,
  IconToggle,
  Select,
  selectTriggerPropDefs,
  Text,
  ToggleGroup,
} from '..';

const meta = {
  title: 'Controls/ButtonGroup',
  component: ButtonGroup,
  args: {
    orientation: buttonGroupPropDefs.orientation.default,
    size: '2',
    variant: 'surface',
  },
  argTypes: {
    orientation: { control: 'inline-radio', options: buttonGroupPropDefs.orientation.values },
    size: { control: 'inline-radio', options: buttonGroupPropDefs.size.values },
    variant: { control: 'select', options: buttonGroupPropDefs.variant.values },
    shape: { control: 'inline-radio', options: buttonGroupPropDefs.shape.values },
    color: { control: 'select', options: buttonGroupPropDefs.color.values },
    highContrast: { control: 'boolean' },
  },
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof ButtonGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <ButtonGroup aria-label="Message actions" {...args}>
      <Button>Archive</Button>
      <Button>Report</Button>
      <Button>Snooze</Button>
      <IconButton aria-label="More options">
        <ChevronDown16 />
      </IconButton>
    </ButtonGroup>
  ),
};

export const Variants: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-4)' }}
    >
      {buttonGroupPropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <ButtonGroup aria-label="Message actions" {...args} variant={variant}>
            <Button>Archive</Button>
            <Button>Report</Button>
            <Button>Snooze</Button>
            <IconButton aria-label="More options">
              <ChevronDown16 />
            </IconButton>
          </ButtonGroup>
          <ButtonGroup aria-label="Message actions" {...args} variant={variant} highContrast>
            <Button>Archive</Button>
            <Button>Report</Button>
            <Button>Snooze</Button>
            <IconButton aria-label="More options">
              <ChevronDown16 />
            </IconButton>
          </ButtonGroup>
        </React.Fragment>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-5)' }}>
      {buttonGroupPropDefs.variant.values.map((variant) => (
        <div key={variant} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
          {buttonPropDefs.size.values.map((size) => (
            <ButtonGroup key={size} aria-label="Pagination" {...args} variant={variant} size={size}>
              <Button>Previous</Button>
              <Button>Next</Button>
              <IconButton aria-label="Add">
                <Plus16 />
              </IconButton>
            </ButtonGroup>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Colors: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {(['warning', 'info', 'danger', 'success'] as const).map((color) => (
        <div key={color} style={{ display: 'flex', gap: 'var(--space-4)' }}>
          {buttonGroupPropDefs.variant.values.map((variant) => (
            <ButtonGroup key={variant} aria-label="Save" {...args} variant={variant} color={color}>
              <Button>Save</Button>
              <IconButton aria-label="More save options">
                <ChevronDown16 />
              </IconButton>
            </ButtonGroup>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Orientation: Story = {
  args: {
    orientation: 'vertical',
  },
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {buttonGroupPropDefs.variant.values.map((variant) => (
        <ButtonGroup key={variant} aria-label="Text formatting" {...args} variant={variant}>
          <IconButton aria-label="Bold">
            <Bold16 />
          </IconButton>
          <IconButton aria-label="Italic">
            <Italic16 />
          </IconButton>
          <IconButton aria-label="Underline">
            <Underline16 />
          </IconButton>
        </ButtonGroup>
      ))}
      {buttonGroupPropDefs.variant.values.map((variant) => (
        <ButtonGroup key={variant} aria-label="Position" {...args} variant={variant}>
          <Button>Top</Button>
          <Button>Middle</Button>
          <Button>Bottom</Button>
        </ButtonGroup>
      ))}
    </div>
  ),
};

export const Nested: Story = {
  render: (args) => (
    <ButtonGroup aria-label="Pagination" {...args}>
      <ButtonGroup aria-label="Previous and next page">
        <IconButton aria-label="Previous">
          <ArrowLeft16 />
        </IconButton>
        <IconButton aria-label="Next">
          <ArrowRight16 />
        </IconButton>
      </ButtonGroup>
      <ButtonGroup aria-label="Pages">
        <Button>1</Button>
        <Button>2</Button>
        <Button>3</Button>
      </ButtonGroup>
    </ButtonGroup>
  ),
};

export const SplitButton: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
      {buttonGroupPropDefs.variant.values.map((variant) => (
        <ButtonGroup key={variant} aria-label="Follow" {...args} variant={variant}>
          <Button>Follow</Button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger>
              <IconButton aria-label="More follow options">
                <ChevronDown16 />
              </IconButton>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content align="end">
              <DropdownMenu.Item>Mute conversation</DropdownMenu.Item>
              <DropdownMenu.Item>Mark as read</DropdownMenu.Item>
              <DropdownMenu.Separator />
              <DropdownMenu.Item color="danger">Block user</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </ButtonGroup>
      ))}
    </div>
  ),
};

const textStyles = { paragraph: 'Paragraph', heading1: 'Heading 1', heading2: 'Heading 2', quote: 'Quote' };

const EditorToolbar = (props: React.ComponentProps<typeof ButtonGroup>) => {
  const [textStyle, setTextStyle] = React.useState<keyof typeof textStyles>('paragraph');
  const [marks, setMarks] = React.useState<string[]>(['bold', 'underline']);
  return (
    <ButtonGroup aria-label="Text editor toolbar" {...props}>
      <ButtonGroup aria-label="History">
        <IconButton aria-label="Undo">
          <RotateLeft16 />
        </IconButton>
        <IconButton aria-label="Redo" disabled>
          <RotateLeft16 style={{ transform: 'scaleX(-1)' }} />
        </IconButton>
      </ButtonGroup>
      <ButtonGroup aria-label="Text style">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            <Button style={{ minWidth: 120, justifyContent: 'space-between' }}>
              {textStyles[textStyle]}
              <ChevronDown16 />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="start">
            <DropdownMenu.RadioGroup
              value={textStyle}
              onValueChange={(value) => setTextStyle(value as keyof typeof textStyles)}
            >
              {Object.entries(textStyles).map(([value, label]) => (
                <DropdownMenu.RadioItem key={value} value={value}>
                  {label}
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </ButtonGroup>
      <ToggleGroup aria-label="Formatting" multiple value={marks} onValueChange={setMarks}>
        <IconToggle value="bold" aria-label="Bold">
          <Bold16 />
        </IconToggle>
        <IconToggle value="italic" aria-label="Italic">
          <Italic16 />
        </IconToggle>
        <IconToggle value="underline" aria-label="Underline">
          <Underline16 />
        </IconToggle>
        <IconToggle value="strikethrough" aria-label="Strikethrough">
          <Strikethrough16 />
        </IconToggle>
      </ToggleGroup>
      <ToggleGroup aria-label="Alignment" defaultValue={['left']}>
        <IconToggle value="left" aria-label="Align left">
          <AlignLeft16 />
        </IconToggle>
        <IconToggle value="center" aria-label="Align center">
          <AlignCenter16 />
        </IconToggle>
        <IconToggle value="right" aria-label="Align right">
          <AlignRight16 />
        </IconToggle>
      </ToggleGroup>
      <ButtonGroup aria-label="Insert">
        <IconToggle aria-label="Link">
          <Link16 />
        </IconToggle>
        <Button>
          <Message16 />
          Comment
        </Button>
      </ButtonGroup>
    </ButtonGroup>
  );
};

export const Toolbar: Story = {
  render: (args) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', alignItems: 'center', gap: 'var(--space-4)' }}>
      {buttonGroupPropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <EditorToolbar {...args} variant={variant} />
        </React.Fragment>
      ))}
    </div>
  ),
};

export const WithSelect: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {buttonGroupPropDefs.variant.values
        .filter((variant) => (selectTriggerPropDefs.variant.values as readonly string[]).includes(variant))
        .map((variant) => (
          <ButtonGroup key={variant} aria-label="Currency conversion" {...args} variant={variant}>
            <Select.Root defaultValue="usd" items={{ usd: 'USD', eur: 'EUR', gbp: 'GBP' }}>
              <Select.Trigger aria-label="Currency" placeholder="Currency" />
              <Select.Content>
                <Select.Item value="usd">USD</Select.Item>
                <Select.Item value="eur">EUR</Select.Item>
                <Select.Item value="gbp">GBP</Select.Item>
              </Select.Content>
            </Select.Root>
            <Button>Convert</Button>
            <IconButton aria-label="Copy">
              <Copy16 />
            </IconButton>
          </ButtonGroup>
        ))}
    </div>
  ),
};

export const Shape: Story = {
  args: { shape: 'round' },
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {buttonGroupPropDefs.variant.values.map((variant) => (
        <div key={variant} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
          <ButtonGroup aria-label="Message actions" {...args} variant={variant}>
            <Button>Archive</Button>
            <Button>Snooze</Button>
            <IconButton aria-label="More options">
              <ChevronDown16 />
            </IconButton>
          </ButtonGroup>
          <ToggleGroup
            aria-label="Alignment"
            orientation={args.orientation}
            size={args.size}
            variant={variant}
            shape={args.shape}
            color={args.color}
            highContrast={args.highContrast}
            defaultValue={['left']}
          >
            <IconToggle value="left" aria-label="Align left">
              <AlignLeft16 />
            </IconToggle>
            <IconToggle value="center" aria-label="Align center">
              <AlignCenter16 />
            </IconToggle>
            <IconToggle value="right" aria-label="Align right">
              <AlignRight16 />
            </IconToggle>
          </ToggleGroup>
          {(selectTriggerPropDefs.variant.values as readonly string[]).includes(variant) && (
            <ButtonGroup aria-label="Currency conversion" {...args} variant={variant}>
              <Select.Root defaultValue="usd" items={{ usd: 'USD', eur: 'EUR', gbp: 'GBP' }}>
                <Select.Trigger aria-label="Currency" placeholder="Currency" />
                <Select.Content>
                  <Select.Item value="usd">USD</Select.Item>
                  <Select.Item value="eur">EUR</Select.Item>
                  <Select.Item value="gbp">GBP</Select.Item>
                </Select.Content>
              </Select.Root>
              <Button>Convert</Button>
            </ButtonGroup>
          )}
          <IconButton aria-label="Add" shape={args.shape} variant={variant}>
            <Plus16 />
          </IconButton>
        </div>
      ))}
    </div>
  ),
};

export const LabelledByText: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
      <Text id="alignment-label" size="2" color="gray">
        Alignment
      </Text>
      <ButtonGroup aria-labelledby="alignment-label" {...args}>
        <Button>Left</Button>
        <Button>Center</Button>
        <Button>Right</Button>
      </ButtonGroup>
    </div>
  ),
};

export const States: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {buttonGroupPropDefs.variant.values.map((variant) => (
        <ButtonGroup key={variant} aria-label="Button states" {...args} variant={variant}>
          <Button>Enabled</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
          <IconButton aria-label="Delete">
            <Trash16 />
          </IconButton>
        </ButtonGroup>
      ))}
    </div>
  ),
};
