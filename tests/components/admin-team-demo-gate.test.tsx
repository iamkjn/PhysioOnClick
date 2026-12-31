import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/firebase', () => ({ auth: {} }))
const onAuthStateChanged = vi.fn((_auth: unknown, _cb: (user: unknown) => void) => () => {})
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (auth: unknown, cb: (user: unknown) => void) => onAuthStateChanged(auth, cb),
  signOut: vi.fn(),
}))
const isAdminUser = vi.fn()
vi.mock('@/lib/admin-auth', () => ({ isAdminUser: (...args: unknown[]) => isAdminUser(...(args as [])) }))
vi.mock('@/components/admin-sign-in', () => ({ AdminSignIn: () => <div>sign-in</div> }))
vi.mock('@/app/admin/team-demo/workspace', () => ({ default: () => <div>workspace</div> }))

import { AdminTeamDemoGate } from '@/components/admin-team-demo-gate'

function signedIn(user: unknown) {
  let callback: (user: unknown) => void = () => {}
  onAuthStateChanged.mockImplementationOnce((_auth: unknown, cb: (user: unknown) => void) => {
    callback = cb
    return () => {}
  })
  render(<AdminTeamDemoGate />)
  callback(user)
}

describe('AdminTeamDemoGate', () => {
  it('shows the sign-in screen, not the workspace, when signed out', async () => {
    signedIn(null)
    await waitFor(() => expect(screen.getByText('sign-in')).toBeInTheDocument())
    expect(screen.queryByText('workspace')).toBeNull()
  })

  it('refuses a signed-in account that is not an admin', async () => {
    isAdminUser.mockResolvedValueOnce(false)
    signedIn({ uid: 'patient-1' })
    await waitFor(() => expect(screen.getByText(/doesn.t have admin access/)).toBeInTheDocument())
    expect(screen.queryByText('workspace')).toBeNull()
  })

  it('shows the workspace to an admin', async () => {
    isAdminUser.mockResolvedValueOnce(true)
    signedIn({ uid: 'admin-1' })
    await waitFor(() => expect(screen.getByText('workspace')).toBeInTheDocument())
  })

  it('falls back to sign-in when the admin check fails', async () => {
    isAdminUser.mockRejectedValueOnce(new Error('network error'))
    signedIn({ uid: 'admin-1' })
    await waitFor(() => expect(screen.getByText('sign-in')).toBeInTheDocument())
  })
})
