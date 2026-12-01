import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import AuthPage from '../src/pages/Auth'
import { StoreProvider } from '../src/lib/store'

function renderAuth(path = '/login') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/register" element={<AuthPage />} />
          <Route path="/" element={<p>Home page</p>} />
        </Routes>
      </StoreProvider>
    </MemoryRouter>,
  )
}

/** Submit the form that contains the given button directly.
 * Clicking the submit button would let jsdom's native HTML5 validation
 * (type="email") block the submit; firing submit on the form exercises
 * the app's own validation instead. */
function submitForm(button: HTMLElement) {
  const form = button.closest('form')
  if (!form) throw new Error('button is not inside a form')
  fireEvent.submit(form)
}

function submitByName(name: RegExp) {
  submitForm(screen.getByRole('button', { name }))
}

beforeEach(() => {
  localStorage.clear()
})

describe('login validation (as implemented in Auth.tsx)', () => {
  it('rejects an invalid email before calling the store', () => {
    renderAuth()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Demo1234!' } })
    submitByName(/sign in/i)
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.')
  })

  it('requires a password', () => {
    renderAuth()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'demo@musk.app' } })
    submitByName(/sign in/i)
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your password.')
  })

  it('shows the store error for a wrong password', async () => {
    renderAuth()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'demo@musk.app' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Wrong1234!' } })
    submitByName(/sign in/i)
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect password. Please try again.')
  })

  it('signs in with the demo credentials and navigates to home', async () => {
    renderAuth()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'demo@musk.app' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Demo1234!' } })
    submitByName(/sign in/i)
    // On success AuthPage navigates to '/', so the login card unmounts.
    expect(await screen.findByText('Home page')).toBeInTheDocument()
    expect(screen.queryByText('Sign in to continue to MUSK.')).toBeNull()
  })
})

describe('register validation (as implemented in Auth.tsx)', () => {
  function openRegister() {
    renderAuth()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText('Create your account')).toBeInTheDocument()
  }

  it('requires a display name of at least 2 characters', () => {
    openRegister()
    submitByName(/create account/i)
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your display name.')
  })

  it('rejects a username under 3 characters', () => {
    openRegister()
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Test Person' } })
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'ab' } })
    submitByName(/create account/i)
    // The message shows twice: once as the live inline hint under the
    // username field and once as the submit error box.
    expect(screen.getAllByText('Username must be 3–20 characters, letters, numbers and underscores only.').length).toBeGreaterThanOrEqual(1)
  })

  it('rejects a username with disallowed characters', () => {
    openRegister()
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Test Person' } })
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'bad name!' } })
    submitByName(/create account/i)
    expect(screen.getAllByText('Username must be 3–20 characters, letters, numbers and underscores only.').length).toBeGreaterThanOrEqual(1)
  })

  it('requires a password of 8+ characters with a number', () => {
    openRegister()
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Test Person' } })
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'testperson' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@musk.app' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } })
    submitByName(/create account/i)
    expect(screen.getByRole('alert')).toHaveTextContent('Password must be at least 8 characters and include a number.')
  })

  it('shows the password-strength meter while typing', () => {
    openRegister()
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Demo1234!' } })
    expect(screen.getByText(/Password strength:/)).toHaveTextContent('Strong')
  })

  it('creates the account and moves to email verification', async () => {
    openRegister()
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Test Person' } })
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'testperson' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@musk.app' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password1' } })
    submitByName(/create account/i)
    expect(await screen.findByText('Verify your email')).toBeInTheDocument()
    expect(screen.getByText('Demo notice — your verification code')).toBeInTheDocument()
  })
})
