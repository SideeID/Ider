import { Bike, Mountain } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { PageShell } from '@/components/layout/PageShell'

export function Playground() {
  const [bike, setBike] = useState<'mtb' | 'road'>('mtb')
  const [easy, setEasy] = useState(false)
  return (
    <PageShell>
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-3xl">Ider</h1>
      <Segmented label="Jenis sepeda" value={bike} onChange={setBike}
        options={[{ value: 'mtb', label: 'MTB' }, { value: 'road', label: 'Roadbike' }]} />
      <Chip pressed={easy} onPressedChange={setEasy} icon={<Mountain className="size-4" />}>Santai</Chip>
      <Input placeholder="Mau gowes ke mana?" />
      <Button><Bike className="size-4" /> Buat rute</Button>
      <Button variant="secondary">Batal</Button>
    </div>
    </PageShell>
  )
}
