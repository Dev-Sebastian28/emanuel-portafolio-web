'use client'

import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useRef } from 'react'
import { Marcador } from '@/components/Marcador'
import { EVENTO_LISTA } from '@/components/PantallaCarga'
import type { SitioVista } from '@/lib/vista'
import styles from './Entrada.module.css'

gsap.registerPlugin(useGSAP, ScrollTrigger)

export function Entrada({ sitio }: { sitio: SitioVista }) {
  const seccion = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const marco = useRef<HTMLDivElement>(null)
  const enfoque = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const contador = useRef<HTMLSpanElement>(null)
  const palabras = sitio.nombre.trim().split(/\s+/)
  const nombre = palabras[0] || sitio.nombre
  const apellido = palabras.slice(1).join(' ')
  const hayVideo = Boolean(sitio.videoEntrada || sitio.videoEntradaVertical)

  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const escena = stage.current
      const cuadro = marco.current
      const foco = enfoque.current
      if (!escena || !cuadro || !foco) return
      const medida = () => {
        const w = escena.clientWidth, h = escena.clientHeight
        if (h > w) {
          const ancho = Math.min(w * .56, h * .259)
          return { w: ancho, h: ancho * 16 / 9 }
        }
        const ancho = Math.min(w * .36, h * .64)
        return { w: ancho, h: ancho * 9 / 16 }
      }
      const ajustar = () => escena.style.setProperty('--alto-visor', `${medida().h}px`)
      ajustar()
      ScrollTrigger.addEventListener('refreshInit', ajustar)
      gsap.set(cuadro, { x: 0, y: 0, xPercent: -50, yPercent: -50 })
      const intro = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
        .from('[data-palabra]', { yPercent: 110, duration: 1.2, stagger: .1 }, .15)
        .fromTo(cuadro, { clipPath: 'inset(50% 0% 50% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power3.inOut' }, .35)
        .from('[data-hud]', { opacity: 0, duration: .5 }, 1.1)
        .from('[data-sub], [data-hint]', { opacity: 0, y: 14, duration: .9 }, .9)
      let iniciado = false
      const empezar = () => { iniciado = true; intro.play() }
      if (document.documentElement.dataset.lista) empezar()
      else window.addEventListener(EVENTO_LISTA, empezar, { once: true })
      const respaldo = window.setTimeout(() => { if (!iniciado) empezar() }, 4000)

      gsap.timeline({ scrollTrigger: {
        trigger: escena, start: 'top top', end: () => `+=${escena.clientHeight * 1.5}`,
        pin: true, scrub: true, invalidateOnRefresh: true,
      }, defaults: { ease: 'none' } })
        .fromTo(cuadro, { width: () => medida().w, height: () => medida().h },
          { width: () => escena.clientWidth, height: () => escena.clientHeight, ease: 'power2.inOut', duration: .72 }, 0)
        .fromTo('[data-hud]', { '--hdr': '0px' }, { '--hdr': '64px', duration: .72, ease: 'power2.inOut' }, 0)
        .to('[data-nombre]', { xPercent: -12, yPercent: -55, duration: .6 }, 0)
        .to('[data-apellido]', { xPercent: 12, yPercent: 55, duration: .6 }, 0)
        .to('[data-sub], [data-hint]', { autoAlpha: 0, duration: .12 }, 0)
        .to('[data-esquina]', { opacity: 0, duration: .12 }, .74)
        .to('[data-info]', { opacity: 0, duration: .12 }, .78)
        .to({}, { duration: .1 })

      // Contador simulado de 24 fps, que acelera al desplazarse.
      let segundos = 0, ultimoY = window.scrollY, velocidad = 1, textoAnterior = ''
      const tic = (_t: number, dt: number) => {
        const y = window.scrollY
        velocidad += (1 + Math.min(Math.abs(y - ultimoY) / Math.max(dt, 1) * 22, 48) - velocidad) * .1
        ultimoY = y
        if (!iniciado || !contador.current) return
        segundos += Math.min(dt, 100) / 1000 * velocidad
        const f = Math.floor(segundos * 24)
        const texto = [Math.floor(f / 86400), Math.floor(f / 1440) % 60, Math.floor(f / 24) % 60, f % 24].map(n => String(n).padStart(2, '0')).join(':')
        if (texto !== textoAnterior) { contador.current.textContent = texto; textoAnterior = texto }
      }
      gsap.ticker.add(tic)
      const mx = gsap.quickTo(foco, 'x', { duration: .25, ease: 'power3.out' })
      const my = gsap.quickTo(foco, 'y', { duration: .25, ease: 'power3.out' })
      let espera: number | undefined
      const mover = (e: PointerEvent) => {
        const r = escena.getBoundingClientRect(), c = cuadro.getBoundingClientRect()
        mx(e.clientX - r.left); my(e.clientY - r.top)
        const dentro = e.clientX > c.left && e.clientX < c.right && e.clientY > c.top && e.clientY < c.bottom
        foco.style.color = dentro ? '#fff' : '#111'
        gsap.to(foco, { opacity: 1, duration: .15, overwrite: 'auto' })
        window.clearTimeout(espera)
        espera = window.setTimeout(() => {
          gsap.fromTo(foco, { scale: 1.25 }, { scale: 1, duration: .3, overwrite: 'auto' })
          if (dentro && video.current) gsap.fromTo(video.current, { filter: 'blur(2px)' }, { filter: 'blur(0px)', duration: .35, overwrite: 'auto' })
          if (e.pointerType !== 'mouse') gsap.to(foco, { opacity: 0, delay: .6, duration: .3 })
        }, 240)
      }
      const salir = () => { window.clearTimeout(espera); gsap.to(foco, { opacity: 0, duration: .2, overwrite: 'auto' }) }
      const puntero = window.matchMedia('(pointer: fine)').matches
      escena.addEventListener(puntero ? 'pointermove' : 'pointerdown', mover)
      escena.addEventListener('pointerleave', salir)
      const observador = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) void video.current?.play().catch(() => {})
        else video.current?.pause()
      }, { threshold: .05 })
      observador.observe(cuadro)
      return () => {
        window.removeEventListener(EVENTO_LISTA, empezar)
        window.clearTimeout(respaldo); window.clearTimeout(espera)
        ScrollTrigger.removeEventListener('refreshInit', ajustar)
        gsap.ticker.remove(tic)
        escena.removeEventListener(puntero ? 'pointermove' : 'pointerdown', mover)
        escena.removeEventListener('pointerleave', salir)
        observador.disconnect()
        gsap.killTweensOf([foco, video.current].filter(Boolean))
      }
    })
    return () => mm.revert()
  }, { scope: seccion })

  return (
    <section id="inicio" ref={seccion} aria-label="Inicio">
      <div ref={stage} className={styles.stage}>
        <h1 className={styles.nombre} aria-label={sitio.nombre}>
          <span data-nombre className={`${styles.palabra} ${styles.primera}`} aria-hidden="true"><span data-palabra>{nombre}</span></span>
          {apellido && <span data-apellido className={`${styles.palabra} ${styles.segunda}`} aria-hidden="true"><span data-palabra>{apellido}</span></span>}
        </h1>
        <p data-sub className={styles.rol}>{sitio.profesion && <strong>{sitio.profesion}</strong>}{sitio.ciudad}</p>
        <div ref={marco} className={styles.marco}>
          {hayVideo ? <video ref={video} autoPlay muted loop playsInline preload="metadata" poster={sitio.portadaEntrada?.src} aria-hidden="true">
            {sitio.videoEntradaVertical && <source src={sitio.videoEntradaVertical.src} type={sitio.videoEntradaVertical.tipo} media="(orientation: portrait)" />}
            {sitio.videoEntrada && <source src={sitio.videoEntrada.src} type={sitio.videoEntrada.tipo} />}
            {!sitio.videoEntrada && sitio.videoEntradaVertical && <source src={sitio.videoEntradaVertical.src} type={sitio.videoEntradaVertical.tipo} />}
          </video> : <Marcador texto="Video de entrada" detalle="Se sube desde el panel: Datos de la página → Entrada." />}
          <div className={styles.sombra} aria-hidden="true" />
          <div data-hud className={styles.hud} aria-hidden="true">
            <span className={styles.rec}><i /> REC</span>
            <span ref={contador} className={styles.tc}>00:00:00:00</span>
            <span data-info className={styles.formato}>4K&nbsp; 24p</span>
            <span data-info className={styles.bateria}><b><i/><i/><i/><i/></b></span>
            <span data-esquina className={`${styles.esquina} ${styles.tl}`} />
            <span data-esquina className={`${styles.esquina} ${styles.tr}`} />
            <span data-esquina className={`${styles.esquina} ${styles.bl}`} />
            <span data-esquina className={`${styles.esquina} ${styles.br}`} />
          </div>
        </div>
        <a data-hint href="#trabajos" className={styles.hint}>Ver trabajos <i aria-hidden="true">↓</i></a>
        <div ref={enfoque} className={styles.enfoque} aria-hidden="true" />
      </div>
    </section>
  )
}
