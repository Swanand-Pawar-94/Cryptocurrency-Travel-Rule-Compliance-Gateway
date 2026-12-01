import { useEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export default function useCinematicMotion(containerRef, sceneProgress) {
  useEffect(() => {
    if (!containerRef.current) return undefined
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const context = gsap.context(() => {
        gsap.to(sceneProgress.current, {
          value: 1,
          ease: 'none',
          scrollTrigger: { trigger: containerRef.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
        })
        gsap.utils.toArray('[data-cinematic-reveal]').forEach((element) => {
          gsap.fromTo(element, { y: 24, autoAlpha: 0 }, {
            y: 0, autoAlpha: 1, duration: 0.75, ease: 'power2.out',
            scrollTrigger: { trigger: element, start: 'top 86%', toggleActions: 'play none none reverse' },
          })
        })
      }, containerRef)
      return () => context.revert()
    })
    return () => media.revert()
  }, [containerRef, sceneProgress])
}
