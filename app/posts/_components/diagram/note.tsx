'use client'

/*
 * A callout for the MDX text, in the same visual family as the diagrams.
 * Wrap it with a .figure class so the colour variables apply, or just use
 * <Note> from the kit, which does that for you.
 */
import type { ReactNode } from 'react'
import s from './styles.module.css'

export function Note({
  children,
  title = 'Note',
  tone = 'info',
}: {
  children: ReactNode
  title?: string
  tone?: 'info' | 'warn'
}) {
  return (
    <aside className={`${s.figure} ${s.note} ${tone === 'warn' ? s.noteWarn : ''}`}>
      <span className={s.noteTag}>{title}</span>
      {children}
    </aside>
  )
}
