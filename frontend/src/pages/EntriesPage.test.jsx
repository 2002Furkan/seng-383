import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import EntriesPage from './EntriesPage'
import * as api from '../api'

vi.mock('../api')

const entry = {
  id: 11,
  entryDate: '2026-11-25',
  text: 'Yönergeleri takip etti.',
  specialistName: 'Demo Uzman',
  edited: true,
}

describe('EntriesPage (TRI-38)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.getChildren.mockResolvedValue([{ id: 1, name: 'Demo Çocuk' }])
    api.getEntries.mockResolvedValue([entry])
  })

  test('parent can read entries but has no create or edit controls', async () => {
    render(<EntriesPage user={{ id: 1, role: 'parent' }} />)

    expect(await screen.findByText(entry.text)).toBeInTheDocument()
    expect(screen.getByText('Düzenlendi')).toBeInTheDocument()
    expect(screen.queryByLabelText('Gözlem')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Düzenle' })).not.toBeInTheDocument()
    expect(screen.getByText(/yalnızca görüntüleyebilir/)).toBeInTheDocument()
  })

  test('specialist can add an entry', async () => {
    api.createEntry.mockResolvedValue(entry)
    render(<EntriesPage user={{ id: 2, role: 'specialist' }} />)

    await screen.findByText(entry.text)
    fireEvent.change(screen.getByLabelText('Gözlem'), { target: { value: 'Yeni not' } })
    fireEvent.click(screen.getByRole('button', { name: 'Not ekle' }))

    await waitFor(() => {
      expect(api.createEntry).toHaveBeenCalledWith(1, expect.objectContaining({ text: 'Yeni not' }))
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Gözlem notu eklendi.')
  })

  test('specialist can edit an entry and sees the edited indicator', async () => {
    api.updateEntry.mockResolvedValue({ ...entry, text: 'Düzeltilmiş not' })
    api.getEntries.mockResolvedValueOnce([entry]).mockResolvedValueOnce([{ ...entry, text: 'Düzeltilmiş not' }])
    render(<EntriesPage user={{ id: 2, role: 'specialist' }} />)

    await screen.findByText(entry.text)
    fireEvent.click(screen.getByRole('button', { name: 'Düzenle' }))
    fireEvent.change(screen.getByLabelText('Gözlem'), { target: { value: 'Düzeltilmiş not' } })
    fireEvent.click(screen.getByRole('button', { name: 'Değişiklikleri kaydet' }))

    await waitFor(() => {
      expect(api.updateEntry).toHaveBeenCalledWith(1, 11, expect.objectContaining({ text: 'Düzeltilmiş not' }))
    })
    expect(await screen.findByText('Düzeltilmiş not')).toBeInTheDocument()
    expect(screen.getByText('Düzenlendi')).toBeInTheDocument()
  })

  test('does not show an entry form when the specialist has no linked child', async () => {
    api.getChildren.mockResolvedValue([])
    render(<EntriesPage user={{ id: 2, role: 'specialist' }} />)

    expect(await screen.findByText('Henüz görüntüleyebileceğiniz bir çocuk yok.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Gözlem')).not.toBeInTheDocument()
  })
})
