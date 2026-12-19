"use client"

import * as React from "react"
import { Command as CommandPrimitive, useCommandState } from "cmdk"
import { cn } from "@/lib/utils"
import { SearchIcon } from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

interface CommandListboxContextValue {
  open: boolean
  setOpen: React.Dispatch<React.SetStateAction<boolean>>
}

const CommandListboxContext =
  React.createContext<CommandListboxContextValue | null>(null)

function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (!ref) continue
      if (typeof ref === "function") {
        ref(node)
      } else {
        (ref as React.MutableRefObject<T | null>).current = node
      }
    }
  }
}

function Command({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive>) {
  const [listOpen, setListOpen] = React.useState(true)
  const contextValue = React.useMemo(
    () => ({ open: listOpen, setOpen: setListOpen }),
    [listOpen]
  )

  return (
    <CommandListboxContext.Provider value={contextValue}>
      <CommandPrimitive
        data-slot="command"
        className={cn(
          "flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground",
          className
        )}
        {...props}
      />
    </CommandListboxContext.Provider>
  )
}

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  className,
  showCloseButton = true,
  commandProps,
  closeLabel,
  ...props
}: React.ComponentProps<typeof Dialog> & {
  title?: string
  description?: string
  className?: string
  showCloseButton?: boolean
  commandProps?: Omit<React.ComponentProps<typeof Command>, "children">
  closeLabel?: string
}) {
  const { className: commandClassName, ...restCommandProps } = commandProps ?? {}

  return (
    <Dialog {...props}>
      <DialogContent
        className={cn("overflow-hidden p-0", className)}
        showCloseButton={showCloseButton}
        closeLabel={closeLabel}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Command
          {...restCommandProps}
          className={cn(
            "**:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]]:px-2 [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5",
            commandClassName
          )}
        >
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  )
}

function CommandInput({
  className,
  wrapperClassName,
  iconClassName,
  endAdornment,
  ref,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input> & {
  wrapperClassName?: string
  iconClassName?: string
  endAdornment?: React.ReactNode
}) {
  const context = React.useContext(CommandListboxContext)
  const isOpen = context?.open ?? true
  const selectedItemId = useCommandState((state) => state.selectedItemId)
  const internalRef = React.useRef<HTMLInputElement>(null)

  // cmdk@1.1.1 spreads caller props before its hardcoded aria-expanded={true}
  // and aria-activedescendant, so synchronize the real DOM attributes post-commit.
  useIsomorphicLayoutEffect(() => {
    const input = internalRef.current
    if (!input) return

    const expectedExpanded = String(isOpen)
    if (input.getAttribute("aria-expanded") !== expectedExpanded) {
      input.setAttribute("aria-expanded", expectedExpanded)
    }

    if (isOpen && selectedItemId && document.getElementById(selectedItemId)) {
      if (input.getAttribute("aria-activedescendant") !== selectedItemId) {
        input.setAttribute("aria-activedescendant", selectedItemId)
      }
    } else if (input.hasAttribute("aria-activedescendant")) {
      input.removeAttribute("aria-activedescendant")
    }
  })

  return (
    <div
      data-slot="command-input-wrapper"
      className={cn("flex h-9 items-center gap-2 border-b px-3", wrapperClassName)}
    >
      <SearchIcon
        className={cn("size-4 shrink-0 opacity-50", iconClassName)}
        aria-hidden="true"
      />
      <CommandPrimitive.Input
        ref={mergeRefs(internalRef, ref)}
        data-slot="command-input"
        className={cn(
          "flex h-10 w-full rounded-md bg-transparent py-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-transparent focus-visible:shadow-[var(--pa-focus-ring)] disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      />
      {endAdornment}
    </div>
  )
}

function CommandToolbar({
  className,
  role = "group",
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="command-toolbar"
      role={role}
      className={cn(
        "flex items-center gap-1 overflow-x-auto border-b px-3 py-2",
        className
      )}
      {...props}
    />
  )
}

function CommandStatus({
  className,
  role = "status",
  "aria-live": ariaLive = "polite",
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="command-status"
      role={role}
      aria-live={ariaLive}
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function CommandList({
  className,
  open = true,
  hidden,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List> & {
  open?: boolean
}) {
  const context = React.useContext(CommandListboxContext)
  const setOpen = context?.setOpen
  const isHidden = hidden ?? !open

  useIsomorphicLayoutEffect(() => {
    setOpen?.(!isHidden)
  }, [setOpen, isHidden])

  return (
    <CommandPrimitive.List
      data-slot="command-list"
      hidden={isHidden}
      className={cn(
        "max-h-[300px] scroll-py-1 overflow-x-hidden overflow-y-auto",
        className
      )}
      {...props}
    />
  )
}

function CommandEmpty({
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className="py-6 text-center text-sm"
      {...props}
    />
  )
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        "overflow-hidden p-1 text-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      className={cn("-mx-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function CommandItem({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function CommandShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandToolbar,
  CommandStatus,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
}
