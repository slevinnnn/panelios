# Respaldo v1 — Sección `#soluciones` en Inicio (lista vertical de 3 filas con preview en hover)

Guardado antes de migrar `#soluciones` al acordeón fotográfico horizontal a pantalla completa.
También existe el commit base de Git local (`chore: respaldo inicial antes de acordeón de soluciones en inicio`) para revertir cualquier archivo con `git checkout` si se desea volver a esta versión.

## Copy (`src/lib/home-data.ts`)
- `heading`: `"Tres caminos pensados para la realidad eléctrica de tu casa"`
- `intro`: `"Cada vivienda tiene un perfil de consumo y un entorno distinto. Revisa nuestras tres alternativas residenciales y elige la que mejor acompaña a tu hogar."`

## Estructura JSX (`src/app/page.tsx`, sección `#soluciones`)
```tsx
<ul className="home-solutions-list">
  {HOME_SOLUTIONS.items.map((item, index) => {
    const isPreviewFailed = Boolean(failedSolutionPreviews[item.id]);
    return (
      <ScrollReveal
        key={item.id}
        as="li"
        variant="card"
        delayMs={SECTION_CASCADE_DELAYS_MS.cards}
        staggerIndex={index}
      >
        <Link
          href={item.href}
          className="home-solution-row"
          data-hero-morph-trigger="true"
          onClick={(event) => handleSolutionRowClick(event, item)}
        >
          <h3 className="home-solution-title">{item.title}</h3>
          <p className="home-solution-desc">{item.description}</p>
          <span
            className={`home-solution-preview${
              isPreviewFailed ? " home-solution-preview--fallback" : ""
            }`}
            aria-hidden="true"
          >
            {!isPreviewFailed && (
              <img
                src={item.previewImageSrc}
                alt=""
                width={148}
                height={96}
                loading="lazy"
                decoding="async"
                className="home-solution-preview-img"
                onError={() =>
                  setFailedSolutionPreviews((prev) =>
                    prev[item.id] ? prev : { ...prev, [item.id]: true },
                  )
                }
              />
            )}
          </span>
          <span className="home-solution-arrow" aria-hidden="true">
            →
          </span>
        </Link>
      </ScrollReveal>
    );
  })}
</ul>
```

## Estilos CSS (`src/app/home.css`)
```css
.home-solutions-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--home-border);
}

.home-solution-row {
  display: grid;
  grid-template-columns: minmax(170px, 220px) minmax(0, 1fr) 148px 40px;
  gap: 16px 28px;
  align-items: center;
  padding: 24px 20px;
  border-bottom: 1px solid var(--home-border);
  border-radius: 10px;
  color: var(--home-ink);
  transition:
    background-color 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 200ms cubic-bezier(0.16, 1, 0.3, 1);
}

.home-solution-preview {
  display: block;
  width: 148px;
  height: 96px;
  aspect-ratio: 16 / 10;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--home-border, #b6c2cc);
  background-color: var(--home-surface-soft, #edf1f4);
  box-shadow: 0 10px 24px rgba(12, 19, 23, 0.14);
  flex-shrink: 0;
  pointer-events: none;
  opacity: 0;
  transform: translate3d(8px, 0, 0) scale(0.96);
}
```
