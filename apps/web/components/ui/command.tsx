"use client"

import * as React from "react"
import { SearchIcon } from "lucide-react"
import { Slot } from "radix-ui"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import {
  getComboboxAriaProps,
  getNextCommandIndex,
  matchesCommandFilter,
  resolveActiveCommandIndex,
  shouldSelectOnEnter,
  type CommandNavigationKey,
} from "./command-logic"

interface RegisteredCommandItem {
  id: string
  value: string
  disabled: boolean
  element: HTMLElement | null
  onSelectRef: React.RefObject<((value: string) => void) | undefined>
}

interface CommandContextValue {
  inputId: string
  labelId: string | undefined
  listId: string
  search: string
  setSearch: (value: string) => void
  shouldFilter: boolean
  filter: (value: string, search: string, keywords?: readonly string[]) => boolean
  isOpen: boolean
  isListMounted: boolean
  dismissed: boolean
  setListMounted: (mounted: boolean) => void
  activeId: string | null
  setActiveId: (id: string | null) => void
  visibleItemCount: number
  registerItem: (item: RegisteredCommandItem) => () => void
}

const CommandContext = React.createContext<CommandContextValue | null>(null)

function useCommandContext(componentName: string): CommandContextValue {
  const context = React.useContext(CommandContext)
  if (!context) {
    throw new Error(`${componentName} must be used within a Command component.`)
  }
  return context
}

interface CommandGroupContextValue {
  registerGroupItem: (id: string) => () => void
}

const CommandGroupContext = React.createContext<CommandGroupContextValue | null>(null)

function sortByDomOrder(items: RegisteredCommandItem[]): RegisteredCommandItem[] {
  return [...items].sort((a, b) => {
    if (!a.element || !b.element || a.element === b.element) return 0
    const position = a.element.compareDocumentPosition(b.element)
    if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1
    if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1
    return 0
  })
}

export interface CommandProps extends React.ComponentProps<"div"> {
  label?: string
  shouldFilter?: boolean
  filter?: (value: string, search: string, keywords?: readonly string[]) => boolean
  loop?: boolean
}

function Command({
  className,
  label,
  shouldFilter = true,
  filter = matchesCommandFilter,
  loop = false,
  onKeyDown,
  children,
  ...props
}: CommandProps) {
  const baseId = React.useId()
  const inputId = `${baseId}-input`
  const labelId = label ? `${baseId}-label` : undefined
  const listId = `${baseId}-list`

  const [search, setSearchState] = React.useState("")
  const [isListMounted, setIsListMounted] = React.useState(false)
  const [dismissed, setDismissed] = React.useState(false)
  const [activeIdState, setActiveIdState] = React.useState<string | null>(null)

  const itemsMapRef = React.useRef<Map<string, RegisteredCommandItem>>(new Map())
  const [orderedItems, setOrderedItems] = React.useState<RegisteredCommandItem[]>([])

  const syncOrderedItems = React.useCallback(() => {
    setOrderedItems(sortByDomOrder(Array.from(itemsMapRef.current.values())))
  }, [])

  const registerItem = React.useCallback(
    (item: RegisteredCommandItem) => {
      itemsMapRef.current.set(item.id, item)
      syncOrderedItems()
      return () => {
        itemsMapRef.current.delete(item.id)
        syncOrderedItems()
      }
    },
    [syncOrderedItems]
  )

  const setSearch = React.useCallback((next: string) => {
    setSearchState((prev) => {
      if (prev === next) return prev
      return next
    })
    setDismissed(false)
    setActiveIdState(null)
  }, [])

  const enabledItems = React.useMemo(
    () => orderedItems.filter((item) => !item.disabled),
    [orderedItems]
  )

  const enabledIds = React.useMemo(
    () => enabledItems.map((item) => item.id),
    [enabledItems]
  )

  const resolvedIndex = resolveActiveCommandIndex(enabledIds, activeIdState)
  const activeId = resolvedIndex >= 0 ? enabledIds[resolvedIndex] ?? null : null
  const isOpen = isListMounted && !dismissed && orderedItems.length > 0

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented) return

    if (event.key === "Escape") {
      if (isOpen) {
        setDismissed(true)
        setActiveIdState(null)
      }
      return
    }

    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      if (dismissed && isListMounted && orderedItems.length > 0) {
        setDismissed(false)
      }
      if (!isListMounted || enabledItems.length === 0) return

      event.preventDefault()
      const nextIndex = getNextCommandIndex(
        resolvedIndex,
        enabledItems.length,
        event.key as CommandNavigationKey,
        loop
      )
      const nextItem = enabledItems[nextIndex]
      if (nextItem) {
        setActiveIdState(nextItem.id)
        nextItem.element?.scrollIntoView?.({ block: "nearest" })
      }
      return
    }

    if (shouldSelectOnEnter(event.key, event.nativeEvent.isComposing, event.defaultPrevented)) {
      if (!isOpen || resolvedIndex < 0) return
      const activeItem = enabledItems[resolvedIndex]
      if (!activeItem) return
      event.preventDefault()
      activeItem.onSelectRef.current?.(activeItem.value)
    }
  }

  const contextValue = React.useMemo<CommandContextValue>(
    () => ({
      inputId,
      labelId,
      listId,
      search,
      setSearch,
      shouldFilter,
      filter,
      isOpen,
      isListMounted,
      dismissed,
      setListMounted: setIsListMounted,
      activeId,
      setActiveId: setActiveIdState,
      visibleItemCount: orderedItems.length,
      registerItem,
    }),
    [
      inputId,
      labelId,
      listId,
      search,
      setSearch,
      shouldFilter,
      filter,
      isOpen,
      isListMounted,
      dismissed,
      activeId,
      orderedItems.length,
      registerItem,
    ]
  )

  return (
    <CommandContext.Provider value={contextValue}>
      <div
        data-slot="command"
        className={cn(
          "flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground",
          className
        )}
        onKeyDown={handleKeyDown}
        {...props}
      >
        {label ? (
          <label id={labelId} htmlFor={inputId} className="sr-only">
            {label}
          </label>
        ) : null}
        {children}
      </div>
    </CommandContext.Provider>
  )
}

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  className,
  showCloseButton = true,
  commandProps,
  ...props
}: React.ComponentProps<typeof Dialog> & {
  title?: string
  description?: string
  className?: string
  showCloseButton?: boolean
  commandProps?: Omit<CommandProps, "children">
}) {
  const { className: commandClassName, label: commandLabel, ...restCommandProps } =
    commandProps ?? {}

  return (
    <Dialog {...props}>
      <DialogContent
        className={cn("overflow-hidden p-0", className)}
        showCloseButton={showCloseButton}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Command
          label={commandLabel ?? title}
          className={cn(
            "**:data-[slot=command-input-wrapper]:h-12 [&_[data-slot=command-group-heading]]:px-2 [&_[data-slot=command-group-heading]]:font-medium [&_[data-slot=command-group-heading]]:text-muted-foreground [&_[data-slot=command-group]]:px-2 [&_[data-slot=command-group]:not([hidden])_~[data-slot=command-group]]:pt-0 [&_[data-slot=command-input-wrapper]_svg]:h-5 [&_[data-slot=command-input-wrapper]_svg]:w-5 [&_[data-slot=command-input]]:h-12 [&_[data-slot=command-item]]:px-2 [&_[data-slot=command-item]]:py-3 [&_[data-slot=command-item]_svg]:h-5 [&_[data-slot=command-item]_svg]:w-5",
            commandClassName
          )}
          {...restCommandProps}
        >
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  )
}

export interface CommandInputProps
  extends Omit<React.ComponentProps<"input">, "value" | "onChange"> {
  value?: string
  onValueChange?: (value: string) => void
  onChange?: React.ChangeEventHandler<HTMLInputElement>
  bare?: boolean
}

function CommandInput({
  className,
  value,
  onValueChange,
  onChange,
  bare = false,
  id,
  ...props
}: CommandInputProps) {
  const { inputId, listId, isOpen, activeId, search, setSearch } =
    useCommandContext("CommandInput")

  React.useEffect(() => {
    if (value !== undefined && value !== search) {
      setSearch(value)
    }
  }, [value, search, setSearch])

  const ariaProps = getComboboxAriaProps({
    isOpen,
    listId,
    activeOptionId: activeId,
  })

  const inputElement = (
    <input
      data-slot="command-input"
      id={id ?? inputId}
      type="text"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      value={value ?? search}
      onChange={(event) => {
        const nextValue = event.target.value
        setSearch(nextValue)
        onValueChange?.(nextValue)
        onChange?.(event)
      }}
      className={cn(
        bare
          ? undefined
          : "flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-hidden placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...ariaProps}
      {...props}
    />
  )

  if (bare) {
    return inputElement
  }

  return (
    <div
      data-slot="command-input-wrapper"
      className="flex h-9 items-center gap-2 border-b px-3"
    >
      <SearchIcon className="size-4 shrink-0 opacity-50" aria-hidden="true" />
      {inputElement}
    </div>
  )
}

function CommandList({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const {
    listId,
    labelId,
    setListMounted,
    isListMounted,
    dismissed,
    shouldFilter,
    visibleItemCount,
  } = useCommandContext("CommandList")

  React.useEffect(() => {
    setListMounted(true)
    return () => setListMounted(false)
  }, [setListMounted])

  const shouldHide =
    isListMounted && (dismissed || (shouldFilter && visibleItemCount === 0))

  return (
    <div
      data-slot="command-list"
      id={listId}
      role="listbox"
      aria-labelledby={labelId}
      hidden={shouldHide || undefined}
      className={cn(
        "max-h-[300px] scroll-py-1 overflow-x-hidden overflow-y-auto",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

function CommandEmpty({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { isListMounted, shouldFilter, visibleItemCount } =
    useCommandContext("CommandEmpty")

  const showEmpty = isListMounted && visibleItemCount === 0 && shouldFilter

  return (
    <div
      data-slot="command-empty"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(showEmpty ? "py-6 text-center text-sm" : "sr-only", className)}
      {...props}
    >
      {showEmpty ? children : null}
    </div>
  )
}

function CommandToolbar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="command-toolbar"
      role="group"
      className={cn(className)}
      {...props}
    />
  )
}

function CommandStatus({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="command-status"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(className)}
      {...props}
    />
  )
}

export interface CommandGroupProps extends React.ComponentProps<"div"> {
  heading?: React.ReactNode
}

function CommandGroup({
  className,
  heading,
  children,
  ...props
}: CommandGroupProps) {
  const headingId = React.useId()
  const { shouldFilter, isListMounted } = useCommandContext("CommandGroup")
  const [groupItemIds, setGroupItemIds] = React.useState<Set<string>>(() => new Set())

  const registerGroupItem = React.useCallback((id: string) => {
    setGroupItemIds((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
    return () => {
      setGroupItemIds((prev) => {
        if (!prev.has(id)) return prev
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }, [])

  const groupContextValue = React.useMemo<CommandGroupContextValue>(
    () => ({ registerGroupItem }),
    [registerGroupItem]
  )

  const shouldHide = isListMounted && shouldFilter && groupItemIds.size === 0

  return (
    <CommandGroupContext.Provider value={groupContextValue}>
      <div
        data-slot="command-group"
        role="group"
        aria-labelledby={heading ? headingId : undefined}
        hidden={shouldHide || undefined}
        className={cn(
          "overflow-hidden p-1 text-foreground [&_[data-slot=command-group-heading]]:px-2 [&_[data-slot=command-group-heading]]:py-1.5 [&_[data-slot=command-group-heading]]:text-xs [&_[data-slot=command-group-heading]]:font-medium [&_[data-slot=command-group-heading]]:text-muted-foreground",
          className
        )}
        {...props}
      >
        {heading ? (
          <div
            data-slot="command-group-heading"
            id={headingId}
            aria-hidden="true"
          >
            {heading}
          </div>
        ) : null}
        {children}
      </div>
    </CommandGroupContext.Provider>
  )
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="command-separator"
      role="separator"
      className={cn("-mx-1 h-px bg-border", className)}
      {...props}
    />
  )
}

export interface CommandItemProps
  extends Omit<React.ComponentProps<"div">, "onSelect"> {
  value?: string
  keywords?: readonly string[]
  disabled?: boolean
  onSelect?: (value: string) => void
  asChild?: boolean
}

function CommandItem({
  className,
  value = "",
  keywords,
  disabled = false,
  onSelect,
  asChild = false,
  onClick,
  onPointerMove,
  id,
  ...props
}: CommandItemProps) {
  const generatedId = React.useId()
  const optionId = id ?? generatedId
  const {
    search,
    shouldFilter,
    filter,
    activeId,
    setActiveId,
    registerItem,
  } = useCommandContext("CommandItem")
  const groupContext = React.useContext(CommandGroupContext)

  const matches = !shouldFilter || filter(value, search, keywords)

  const elementRef = React.useRef<HTMLElement | null>(null)
  const onSelectRef = React.useRef(onSelect)

  React.useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  React.useEffect(() => {
    if (!matches) return
    const unregisterCommand = registerItem({
      id: optionId,
      value,
      disabled,
      element: elementRef.current,
      onSelectRef,
    })
    const unregisterGroup = groupContext?.registerGroupItem(optionId)
    return () => {
      unregisterCommand()
      unregisterGroup?.()
    }
  }, [matches, optionId, value, disabled, registerItem, groupContext])

  if (!matches) {
    return null
  }

  const isSelected = activeId === optionId && !disabled
  const Comp = asChild ? Slot.Root : "div"

  return (
    <Comp
      ref={(node: HTMLElement | null) => {
        elementRef.current = node
      }}
      data-slot="command-item"
      id={optionId}
      role="option"
      aria-selected={isSelected}
      aria-disabled={disabled || undefined}
      data-selected={isSelected ? "true" : "false"}
      data-disabled={disabled ? "true" : undefined}
      className={cn(
        "relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
        className
      )}
      onPointerMove={(event: React.PointerEvent<HTMLDivElement>) => {
        if (!disabled && activeId !== optionId) {
          setActiveId(optionId)
        }
        onPointerMove?.(event)
      }}
      onClick={(event: React.MouseEvent<HTMLDivElement>) => {
        if (disabled) {
          event.preventDefault()
          return
        }
        onClick?.(event)
        onSelectRef.current?.(value)
      }}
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
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
  CommandToolbar,
  CommandStatus,
}
