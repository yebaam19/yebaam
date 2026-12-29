import { RequestList, type RequestPageProps } from '@/features/cities/components/pricing/RequestList'

export default function RequestsPage(props: RequestPageProps) {
  return <RequestList {...props} inbox={false} />
}
