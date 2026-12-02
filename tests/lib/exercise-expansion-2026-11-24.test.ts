// 2026-11-24 expansion (ex-194..ex-203), approved and published 2026-12-01.
import { describe, expect, it } from 'vitest'
import { exercises, validateDosage } from '@/lib/exercises'
import { EXPANSION_2026_11_24 } from '@/lib/exercises-expansion-2026-11-24'
import { conditions } from '@/lib/conditions'
import { getExerciseBySlug } from '@/lib/exercise-library'
import { buildSearchItems } from '@/lib/library-search'
import { EXERCISE_SEARCH_TITLES, exerciseSearchTitle } from '@/lib/exercise-search-titles'
import { visibleAnatomy } from '@/lib/exercise-anatomy'
import { hasUploadedImage } from '@/lib/exercise-image-prompts'

describe('2026-11-24 expansion release', () => {
  it('serves ex-194..ex-203 after the existing 200, uniquely', () => {
    expect(EXPANSION_2026_11_24.map((e) => e.id)).toEqual(Array.from({ length: 10 }, (_, i) => `ex-${194 + i}`))
    expect(exercises).toHaveLength(216)
    expect(exercises.slice(0, 200).at(-1)!.id).toBe('ex-193')
    expect(new Set(exercises.map((e) => e.slug)).size).toBe(216)
  })

  it('gives each a review date, page, search entry, title, anatomy and image', () => {
    const indexed = new Set(buildSearchItems().map((i) => i.slug))
    for (const e of EXPANSION_2026_11_24) {
      expect(e.draft, e.id).toBeUndefined()
      expect(e.reviewedOn, e.id).toBe('2026-12-01')
      expect(getExerciseBySlug(e.slug)?.id, e.slug).toBe(e.id)
      expect(indexed.has(e.slug), e.slug).toBe(true)
      expect(visibleAnatomy(e.slug), e.slug).not.toBeNull()
      expect(hasUploadedImage(e.id), e.id).toBe(true)
      const name = EXERCISE_SEARCH_TITLES[e.slug]
      expect(exerciseSearchTitle(e.slug, name).length, name).toBeLessThanOrEqual(70)
    }
  })

  it('links the three condition programmes', () => {
    const slugs = new Set(EXPANSION_2026_11_24.map((e) => e.slug))
    const linked = conditions.flatMap((c) => c.program.flatMap((s) => s.exerciseSlugs)).filter((s) => slugs.has(s))
    expect(linked.sort()).toEqual(['assisted-shoulder-external-rotation-stick', 'heel-prop-knee-extension', 'supine-knee-rolls'])
  })

  it('follows the content rules and prescribes no numbers', () => {
    for (const e of EXPANSION_2026_11_24) {
      expect(validateDosage(e.defaultDosage!)).toBeNull()
      expect(Object.keys(e.defaultDosage!)).toEqual(['notes'])
      expect(e.mistakes!.at(-1)).toMatch(/^Stop and message your physio if /)
      expect(JSON.stringify(e)).not.toMatch(/[\u2013\u2014\u2018\u2019\u201c\u201d\u2026]/)
    }
  })
})
