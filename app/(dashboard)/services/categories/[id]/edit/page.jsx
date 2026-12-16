'use client';

import { useParams, useRouter } from 'next/navigation';
import { Button, Spinner } from '@/lib/heroui';
import { useGetCategoryQuery } from '@/redux/services/api';
import CategoryForm from '@/features/categories/components/CategoryForm';

export default function EditServiceCategoryPage() {
    const router = useRouter();
    const { id } = useParams();
    const { data: category, isLoading, isError } = useGetCategoryQuery(id);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-24">
                <Spinner size="lg" />
            </div>
        );
    }

    if (isError || !category) {
        return (
            <div className="flex flex-col items-center justify-center py-24">
                <p className="text-gray-600 mb-4">Category not found</p>
                <Button onPress={() => router.push('/services/categories')}>Back to categories</Button>
            </div>
        );
    }

    return <CategoryForm category={category} type="SERVICE" />;
}
