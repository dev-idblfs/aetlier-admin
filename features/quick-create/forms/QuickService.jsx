'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, Select, SelectItem, Textarea } from '@/lib/heroui';
import SideDrawer from '@/components/ui/SideDrawer';
import { useCreateServiceMutation, useGetCategoriesQuery } from '@/redux/services/api';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { normalizeApiList } from '@/utils/normalizeApiList';
import { CreateNewButton } from '../QuickCreate';

/** Only what booking needs; the public page is filled in later on the service itself. */
export default function QuickService({ onDone, onClose }) {
    const [form, setForm] = useState({ name: '', category_id: '', duration: '30', price: '', description: '' });
    const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
    const { data } = useGetCategoriesQuery({ type: 'SERVICE' });
    const categories = normalizeApiList(data);
    const [createService, { isLoading }] = useCreateServiceMutation();
    const ready = form.name.trim().length >= 2 && form.category_id && Number(form.duration) >= 1
        && Number(form.price) > 0 && form.description.trim().length >= 10;

    const save = async () => {
        try {
            const saved = await createService({
                name: form.name.trim(),
                category_id: form.category_id,
                duration: Number(form.duration),
                selling_price: Number(form.price),
                price: Number(form.price),
                description: form.description.trim(),
                is_active: true,
            }).unwrap();
            toast.success('Service created');
            onDone(saved);
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Failed to create service'));
        }
    };

    return (
        <SideDrawer isOpen onOpenChange={(open) => !open && onClose()} title="New service"
            footer={(
                <>
                    <Button variant="flat" type="button" onPress={onClose}>Cancel</Button>
                    <Button color="primary" type="button" isDisabled={!ready} isLoading={isLoading} onPress={save}>Create service</Button>
                </>
            )}
        >
            <div className="space-y-3">
                <Input label="Service name" isRequired value={form.name} onValueChange={set('name')} maxLength={100} />
                <div className="flex flex-col gap-1">
                    <Select label="Category" placeholder="Select a category" selectedKeys={form.category_id ? [form.category_id] : []}
                        onSelectionChange={(keys) => set('category_id')(Array.from(keys)[0] || '')}>
                        {categories.map((c) => <SelectItem key={c.id} textValue={c.name}>{c.name}</SelectItem>)}
                    </Select>
                    <CreateNewButton type="serviceCategory" onCreated={(c) => set('category_id')(String(c.id))} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <Input label="Duration (minutes)" type="number" min={1} isRequired value={form.duration} onValueChange={set('duration')} />
                    <Input label="Price (₹)" type="number" min={1} isRequired value={form.price} onValueChange={set('price')} />
                </div>
                <Textarea label="Description" isRequired minRows={3} value={form.description} onValueChange={set('description')} maxLength={1000}
                    description="At least 10 characters." />
                <p className="text-xs text-gray-500">Assign doctors on the service or doctor page before it can be booked.</p>
            </div>
        </SideDrawer>
    );
}
