/*
 * UI primitives in the shadcn/ui style (https://ui.shadcn.com, MIT): small, copy-owned
 * components built on Radix UI primitives and Tailwind. Adapted for ReproPack.
 */
import * as React from "react";
import * as DialogP from "@radix-ui/react-dialog";
import * as TabsP from "@radix-ui/react-tabs";
import * as SelectP from "@radix-ui/react-select";
import * as TooltipP from "@radix-ui/react-tooltip";
import * as CheckboxP from "@radix-ui/react-checkbox";
import * as DropdownP from "@radix-ui/react-dropdown-menu";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "../../lib/utils.js";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs",
        accent: "bg-accent text-white hover:bg-accent/90 shadow-xs",
        outline: "border bg-card hover:bg-muted shadow-xs",
        ghost: "hover:bg-muted",
        destructive: "bg-sev-critical text-white hover:bg-sev-critical/90",
      },
      size: { default: "h-8 px-3", sm: "h-7 px-2.5 text-xs", icon: "size-8" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>>(({ className, variant, size, ...p }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...p} />
));
Button.displayName = "Button";

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("rounded-lg border bg-card shadow-xs", className)} {...p} />;
export const CardHeader = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("flex items-center justify-between gap-3 border-b px-4 py-2.5", className)} {...p} />;
export const CardTitle = ({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) => <h2 className={cn("text-[13px] font-semibold", className)} {...p} />;
export const CardContent = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("p-4", className)} {...p} />;

export const Badge = ({ className, ...p }: React.HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-px text-[11.5px] font-medium text-muted-foreground whitespace-nowrap", className)} {...p} />
);

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn("h-8 w-full rounded-md border border-input bg-card px-2.5 text-[13px] shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40", className)} {...p} />
));
Input.displayName = "Input";

export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) => <label className={cn("grid gap-1.5 text-xs font-medium text-muted-foreground", className)} {...p} />;

export const Kbd = ({ className, ...p }: React.HTMLAttributes<HTMLElement>) => <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded border bg-muted px-1 font-mono text-[10.5px] text-muted-foreground", className)} {...p} />;

export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse rounded-md bg-muted", className)} />;

// Tabs
export const Tabs = TabsP.Root;
export const TabsList = ({ className, ...p }: React.ComponentProps<typeof TabsP.List>) => <TabsP.List className={cn("inline-flex h-8 items-center gap-0.5 rounded-md bg-muted p-0.5", className)} {...p} />;
export const TabsTrigger = ({ className, ...p }: React.ComponentProps<typeof TabsP.Trigger>) => (
  <TabsP.Trigger className={cn("inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[13px] font-medium text-muted-foreground transition data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs cursor-pointer [&_svg]:size-3.5", className)} {...p} />
);
export const TabsContent = TabsP.Content;

// Select
export function Select({ value, onValueChange, options, placeholder, label, className }: { value: string; onValueChange: (v: string) => void; options: { value: string; label: React.ReactNode }[]; placeholder?: string; label: string; className?: string }) {
  return (
    <SelectP.Root value={value} onValueChange={onValueChange}>
      <SelectP.Trigger aria-label={label} className={cn("inline-flex h-8 items-center justify-between gap-2 rounded-md border bg-card px-2.5 text-[13px] shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 data-[placeholder]:text-muted-foreground cursor-pointer", className)}>
        <SelectP.Value placeholder={placeholder} />
        <SelectP.Icon><ChevronDown className="size-3.5 opacity-60" /></SelectP.Icon>
      </SelectP.Trigger>
      <SelectP.Portal>
        <SelectP.Content position="popper" sideOffset={4} className="z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border bg-card p-1 shadow-lg">
          <SelectP.Viewport>
            {options.map((o) => (
              <SelectP.Item key={o.value} value={o.value} className="relative flex cursor-pointer select-none items-center rounded px-2 py-1.5 pl-7 text-[13px] outline-none data-[highlighted]:bg-muted">
                <SelectP.ItemIndicator className="absolute left-2"><Check className="size-3.5" /></SelectP.ItemIndicator>
                <SelectP.ItemText>{o.label}</SelectP.ItemText>
              </SelectP.Item>
            ))}
          </SelectP.Viewport>
        </SelectP.Content>
      </SelectP.Portal>
    </SelectP.Root>
  );
}

// Dialog
export const Dialog = DialogP.Root;
export const DialogTrigger = DialogP.Trigger;
export function DialogContent({ title, description, children, className }: { title: string; description?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <DialogP.Portal>
      <DialogP.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px]" />
      <DialogP.Content className={cn("fixed left-1/2 top-1/2 z-50 grid max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-auto rounded-lg border bg-card p-5 shadow-xl", className)}>
        <div className="grid gap-1">
          <DialogP.Title className="text-base font-semibold">{title}</DialogP.Title>
          {description ? <DialogP.Description className="text-[13px] text-muted-foreground">{description}</DialogP.Description> : null}
        </div>
        {children}
        <DialogP.Close className="absolute right-3 top-3 rounded p-1 text-muted-foreground hover:bg-muted cursor-pointer" aria-label="Close"><X className="size-4" /></DialogP.Close>
      </DialogP.Content>
    </DialogP.Portal>
  );
}
export const DialogClose = DialogP.Close;

// Tooltip
export const TooltipProvider = TooltipP.Provider;
export function Tip({ content, children }: { content: React.ReactNode; children: React.ReactElement }) {
  return (
    <TooltipP.Root delayDuration={250}>
      <TooltipP.Trigger asChild>{children}</TooltipP.Trigger>
      <TooltipP.Portal>
        <TooltipP.Content sideOffset={4} className="z-50 max-w-xs rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground shadow-md">{content}</TooltipP.Content>
      </TooltipP.Portal>
    </TooltipP.Root>
  );
}

// Checkbox
export const Checkbox = ({ className, ...p }: React.ComponentProps<typeof CheckboxP.Root>) => (
  <CheckboxP.Root className={cn("grid size-4 shrink-0 place-content-center rounded border border-input bg-card shadow-xs data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 cursor-pointer", className)} {...p}>
    <CheckboxP.Indicator><Check className="size-3" strokeWidth={3} /></CheckboxP.Indicator>
  </CheckboxP.Root>
);

// Dropdown
export const Dropdown = DropdownP.Root;
export const DropdownTrigger = DropdownP.Trigger;
export const DropdownContent = ({ className, ...p }: React.ComponentProps<typeof DropdownP.Content>) => (
  <DropdownP.Portal><DropdownP.Content sideOffset={4} className={cn("z-50 min-w-40 rounded-md border bg-card p-1 shadow-lg", className)} {...p} /></DropdownP.Portal>
);
export const DropdownItem = ({ className, ...p }: React.ComponentProps<typeof DropdownP.Item>) => <DropdownP.Item className={cn("flex cursor-pointer select-none items-center gap-2 rounded px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-muted [&_svg]:size-3.5", className)} {...p} />;
