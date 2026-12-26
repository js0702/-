import type { SanitizedDispatchPayload } from '../types';
import { getTodayDateString, shiftDateString } from './validation';

/**
 * Generates 6 realistic Korean dump dispatch sample records anchored to today.
 * Strictly invoked ONLY on explicit user click in the empty state (<= 10 docs).
 */
export function buildSampleDispatches(): SanitizedDispatchPayload[] {
  const today = getTodayDateString();
  return [
    {
      date: today,
      company: '한일건설',
      siteAddress: '경기 평택시 고덕동 142-3 기반토사 반출',
      vehicleNumber: '경기 06자 4821',
      driverName: '김철수',
      phone: '010-3842-1190',
      bankAccount: '국민 123401-04-567890',
      amount: 550000,
      notes: '25톤 / 오전 07:30 상차, 사토장 직송',
    },
    {
      date: today,
      company: '대성토건',
      siteAddress: '인천 서구 검단신도시 2공구 골재 반입',
      vehicleNumber: '인천 06바 2190',
      driverName: '박영호',
      phone: '010-5519-7402',
      bankAccount: '농협 351-0482-9102-13',
      amount: 600000,
      notes: '혼합골재 3회전, 전자세금계산서 월말 발행',
    },
    {
      date: shiftDateString(today, -1),
      company: '한일건설',
      siteAddress: '경기 평택시 고덕동 142-3 기반토사 반출',
      vehicleNumber: '경기 06자 4821',
      driverName: '김철수',
      phone: '010-3842-1190',
      bankAccount: '국민 123401-04-567890',
      amount: 550000,
      notes: '전일 동일 노선 추가 배차',
    },
    {
      date: shiftDateString(today, -1),
      company: '태영환경개발',
      siteAddress: '경기 화성시 봉담읍 상리 도로확장 현장',
      vehicleNumber: '서울 06가 7734',
      driverName: '이정민',
      phone: '010-9104-3328',
      bankAccount: '신한 110-382-904512',
      amount: 520000,
      notes: '순환골재 운반 / 하차지 담당자 확인 완료',
    },
    {
      date: shiftDateString(today, -3),
      company: '신화이앤씨',
      siteAddress: '충남 아산시 탕정면 물류센터 부지 성토',
      vehicleNumber: '충남 06사 6012',
      driverName: '최동훈',
      phone: '010-6721-8854',
      bankAccount: '우리 1002-748-192034',
      amount: 680000,
      notes: '장거리 단가 적용 (식대 포함)',
    },
    {
      date: shiftDateString(today, -5),
      company: '대성토건',
      siteAddress: '경기 용인시 처인구 원삼면 반도체 클러스터',
      vehicleNumber: '인천 06바 2190',
      driverName: '박영호',
      phone: '010-5519-7402',
      bankAccount: '농협 351-0482-9102-13',
      amount: 620000,
      notes: '야간 작업 할증 미포함 기준',
    },
  ];
}
