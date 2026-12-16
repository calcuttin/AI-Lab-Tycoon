import "@fontsource-variable/dm-sans"
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './valley.css'

async function mount() {
  // Keep the isolated scene study and its fixture data out of production builds.
  // Import App only on the normal path, so the study never opens the saved game.
  const query = new URLSearchParams(location.search);
  const Component = import.meta.env.DEV && query.get('office-study') === 'compare'
    ? (await import('./dev/OfficeComparison')).default
    : import.meta.env.DEV && query.get('garage-study') === '1'
      ? (await import('./dev/GarageStudy')).default
      : import.meta.env.DEV && query.get('office-study') === '1'
        ? (await import('./dev/OfficeStudy')).default
        : import.meta.env.DEV && query.get('employee-study') === '1'
          ? (await import('./dev/EmployeeStudy')).default
          : (await import('./App')).default
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Component />
    </StrictMode>,
  )
}

void mount()
