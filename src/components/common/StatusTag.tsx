import { Tag } from 'antd';
import { statusTag, StatusDef } from '@/constants/enums';

interface Props {
  map: Record<number, StatusDef>;
  value: number | null | undefined;
}

export function StatusTag({ map, value }: Props) {
  const def = statusTag(map, value);
  return <Tag color={def.color}>{def.label}</Tag>;
}
