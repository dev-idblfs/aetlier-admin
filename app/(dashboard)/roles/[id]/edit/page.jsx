import { redirect } from 'next/navigation';

/** Old URL: the role editor now lives at /roles/[id]. */
export default async function EditRoleRedirect({ params }) {
    const { id } = await params;
    redirect(`/roles/${id}`);
}
