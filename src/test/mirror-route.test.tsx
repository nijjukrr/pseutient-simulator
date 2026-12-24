import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { LayoutShell } from '../components/LayoutShell'
import { MirrorView } from '../components/xr/MirrorView'

it.each(['student', 'faculty'] as const)('offers a separate mirror for %s users', role => {
  const navigate = vi.fn()
  const view = render(
    <LayoutShell
      user={{ id: 'demo', email: '', role, name: 'Demo', institution: '', yearOrDepartment: '', isDemo: true }}
      activeRoute="xr-mirror" onNavigate={navigate} onSignOut={() => {}}
    >
      <MirrorView />
    </LayoutShell>
  )
  fireEvent.click(screen.getAllByRole('button', { name: 'X-Ray Mirror' })[0])
  expect(navigate).toHaveBeenCalledWith('xr-mirror')
  const frame = screen.getByTitle('X-Ray Mirror')
  expect(frame.getAttribute('src')).toBe('/xray-mirror/index.html')
  expect(frame.getAttribute('allow')).toContain("microphone 'none'")
  view.unmount()
})
