import React, { useState, useEffect, useMemo } from 'react';
import { Card } from './ui/card';
import { pickCityName, useUserRegion } from '../utils/region';
import { Button } from './ui/button';
import { Search, MapPin, Phone, Clock, Star } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { BUSINESSES_BY_REGION, ORIGINS, YP_CATEGORIES, isLocal, matchOrigin, type Business, type Origin } from '../data/yellowPages';

interface YellowPagesSectionProps {
  category: string;
  onMoreClick?: () => void;
}


export function YellowPagesSection({ category, onMoreClick }: YellowPagesSectionProps) {
  const [activeRegion, setActiveRegion] = useState('대련');
  const [activeSubcategory, setActiveSubcategory] = useState('전체');
  const [origin, setOrigin] = useState<Origin>('전체');
  const [userRegion, setUserRegion] = useState('');
  const [hoveredBusiness, setHoveredBusiness] = useState<number | null>(0);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedBusinessForDetail, setSelectedBusinessForDetail] = useState<Business | null>(null);


  const regions = [
    { id: 'dalian', name: '대련', count: 450 },
    { id: 'beijing', name: '북경', count: 850 },
    { id: 'shanghai', name: '상해', count: 920 },
    { id: 'suzhou', name: '소주', count: 580 },
    { id: 'wuxi', name: '무석', count: 420 },
    { id: 'nanjing', name: '난징', count: 560 },
    { id: 'hangzhou', name: '항저우', count: 640 },
    { id: 'tianjin', name: '천진', count: 780 },
    { id: 'shenzhen', name: '심천', count: 680 },
    { id: 'shenyang', name: '심양', count: 340 },
    { id: 'yanji', name: '연길', count: 290 },
    { id: 'xian', name: '시안', count: 280 },
    { id: 'wuhan', name: '우한', count: 310 },
    { id: 'chengdu', name: '청두', count: 380 },
    { id: 'guangzhou', name: '광저우', count: 720 },
    { id: 'yantai', name: '연태', count: 220 },
    { id: 'weihai', name: '위해', count: 180 },
    { id: 'qingdao', name: '청도', count: 520 }
  ];

  // 회원 지역(가입 이름 '옌타이')을 이 화면의 이름('연태')으로 맞춰 처음 고르고 맨 앞에 둠 — 로그인·로그아웃하면 바로 바뀜
  const myRegion = useUserRegion();
  useEffect(() => {
    const name = pickCityName(regions.map((r) => r.name), myRegion) || '';
    setUserRegion(name);
    if (name) setActiveRegion(name);
  }, [myRegion]);

  // 사용자 지역을 맨 앞으로 정렬
  const sortedRegions = React.useMemo(() => {
    if (!userRegion) return regions;
    
    const userRegionObj = regions.find(r => r.name === userRegion);
    if (!userRegionObj) return regions;
    
    const otherRegions = regions.filter(r => r.name !== userRegion);
    return [userRegionObj, ...otherRegions];
  }, [userRegion]);

  const [showAllRegions, setShowAllRegions] = React.useState(false);

  const subcategories = YP_CATEGORIES.map((name) => ({ id: name, name }));

  const businessesByRegion = BUSINESSES_BY_REGION;

  // 그 지역 업체가 아직 없으면 다른 지역 업체를 보여 주지 않고 '준비 중'으로
  const currentRegionData: Record<string, Business[]> = businessesByRegion[activeRegion] || {};
  // 분류별 목록이 따로 없으면 전체 목록에서 그 분류만 골라 씀 (예: 관광·쇼핑), 한국/현지도 거름
  const baseBusinesses = (activeSubcategory === '전체'
    ? currentRegionData['전체'] || []
    : currentRegionData[activeSubcategory] ?? (currentRegionData['전체'] || []).filter((b) => b.category === activeSubcategory)
  ).filter((b) => matchOrigin(b, origin));

  // CMS 회원 데이터에서 유료/VIP 회원의 업체 정보를 끌어옴
  const memberBusinesses = useMemo<Business[]>(() => {
    try {
      const saved = localStorage.getItem('csm_members');
      if (!saved) return [];
      const members = JSON.parse(saved) as any[];
      return members
        .filter(m =>
          (m.tier === 'paid' || m.tier === 'vip') &&
          m.status === 'active' &&
          m.businessName &&
          (activeRegion === '전체' || m.region === activeRegion) &&
          (activeSubcategory === '전체' || m.businessCategory === activeSubcategory) &&
          origin !== '현지 업체'
        )
        .map(m => ({
          name: m.businessName,
          category: m.businessCategory || '기타',
          address: m.businessAddress || '',
          chineseAddress: m.businessAddress || '',
          phone: m.businessPhone || m.phone || '',
          rating: 5.0,
          isOpen: true,
          description: m.businessDescription || '',
          features: m.businessFeatures || [],
          hours: m.businessHours || '',
          imageUrl: m.businessImage || 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=400&h=300&fit=crop',
          videoUrl: '',
          reviews: 0,
          tier: m.tier,
          isMemberBusiness: true,
        }));
    } catch {
      return [];
    }
  }, [activeRegion, activeSubcategory, origin]);

  // VIP → 유료 → 일반(기존 데이터) 순으로 정렬
  const currentBusinesses = useMemo(() => {
    const vipFirst = memberBusinesses.filter(b => b.tier === 'vip');
    const paidNext = memberBusinesses.filter(b => b.tier === 'paid');
    return [...vipFirst, ...paidNext, ...baseBusinesses];
  }, [memberBusinesses, baseBusinesses]);

  // 선택된 업체 상세 정보
  const selectedBusiness = hoveredBusiness !== null ? currentBusinesses[hoveredBusiness] : currentBusinesses[0];

  return (
    <Card className="p-4">
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-gray-900">{category}</h2>
        </div>
        
        {/* 지역 선택 */}
        <div className="mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            {/* 내 지역 + 상위 4개 항상 표시 */}
            {(showAllRegions ? sortedRegions : sortedRegions.slice(0, 5)).map((region) => (
              <button
                key={region.id}
                onClick={() => {
                  setActiveRegion(region.name);
                  setActiveSubcategory('전체');
                  setHoveredBusiness(0);
                }}
                className={`px-3 py-1.5 text-xs rounded-full transition-colors ${
                  activeRegion === region.name
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {region.name}
              </button>
            ))}
            {/* 더보기 / 접기 버튼 */}
            {!showAllRegions ? (
              <button
                onClick={() => setShowAllRegions(true)}
                className="px-3 py-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
              >
                더보기 ›
              </button>
            ) : (
              <button
                onClick={() => setShowAllRegions(false)}
                className="px-3 py-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
              >
                접기 ↑
              </button>
            )}
          </div>
        </div>
        
        {/* 한국 업체 / 현지 업체 */}
        <div className="flex gap-1 mb-2">
          {ORIGINS.map((o) => (
            <button key={o} onClick={() => { setOrigin(o); setHoveredBusiness(0); }} className={`px-2.5 py-1 rounded-md text-xs ${o === origin ? 'bg-[#03a94d] text-white font-semibold' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{o}</button>
          ))}
        </div>

        {/* 서브카테고리 탭 */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-gray-600 mb-4 pt-3 border-t border-gray-100">
          {subcategories.map((subcat, index) => (
            <div key={subcat.id} className="contents">
              <button
                onClick={() => {
                  setActiveSubcategory(subcat.name);
                  setHoveredBusiness(0);
                }}
                className={`hover:text-blue-600 transition-colors ${
                  activeSubcategory === subcat.name
                    ? 'text-blue-600 font-medium'
                    : 'text-gray-600'
                }`}
              >
                {subcat.name}
              </button>
              {index < subcategories.length - 1 && (
                <span className="text-gray-400">|</span>
              )}
            </div>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative mb-4">
          <input
            type="text"
            placeholder={`${activeRegion} 지역 업체명, 서비스 검색...`}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
          />
          <Search className="absolute right-3 top-2.5 w-4 h-4 text-gray-400" />
        </div>
      </div>

      {/* 좌우 레이아웃 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        {/* 왼쪽: 업체 리스트 */}
        <div className="space-y-2">
          {currentBusinesses.length === 0 && (
            <div className="py-10 text-center text-sm text-gray-500 leading-relaxed">{activeRegion} {origin === '전체' ? '업체' : origin} 정보는 준비 중이에요.<br />한국 가게와 지역 유명 맛집·명소를 곧 올릴게요.</div>
          )}
          {currentBusinesses.slice(0, 4).map((business, index) => (
            <div 
              key={index} 
              onMouseEnter={() => setHoveredBusiness(index)}
              onClick={() => setHoveredBusiness(index)}
              className={`p-3 border rounded-lg cursor-pointer transition-all ${
                hoveredBusiness === index 
                  ? business.tier === 'vip'
                    ? 'border-yellow-400 bg-yellow-50 shadow-md'
                    : business.tier === 'paid'
                    ? 'border-blue-400 bg-blue-50 shadow-md'
                    : 'border-green-500 bg-white shadow-md'
                  : business.tier === 'vip'
                  ? 'border-yellow-200 bg-yellow-50/40 hover:border-yellow-400'
                  : business.tier === 'paid'
                  ? 'border-blue-200 bg-blue-50/30 hover:border-blue-400'
                  : 'border-gray-200 hover:border-green-300 hover:bg-gray-50'
              }`}
            >
              <div className="flex items-start justify-between mb-1">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    {business.tier === 'vip' && (
                      <span className="px-1.5 py-0.5 bg-yellow-400 text-yellow-900 text-[10px] font-bold rounded">👑 VIP</span>
                    )}
                    {business.tier === 'paid' && (
                      <span className="px-1.5 py-0.5 bg-blue-500 text-white text-[10px] font-bold rounded">⭐ 유료</span>
                    )}
                    {isLocal(business) && <span className="px-1.5 py-0.5 bg-orange-50 text-orange-600 text-[10px] font-semibold rounded">현지</span>}
                    <h3 className="text-sm font-medium text-gray-900">{business.name}{business.zhName && <span className="ml-1 text-xs font-normal text-gray-400">{business.zhName}</span>}</h3>
                    {business.isOpen && (
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3 h-3 text-green-500" />
                        <span className="text-xs text-green-600">영업중</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center text-xs text-gray-500 mb-1">
                    <MapPin className="w-3 h-3 mr-1" />
                    <span>{business.address}</span>
                  </div>
                  
                  <div className="flex items-center text-xs text-gray-500">
                    <Phone className="w-3 h-3 mr-1" />
                    <span>{business.phone}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 오른쪽: 상세 정보 */}
        <div className={`border rounded-lg p-2.5 h-fit ${
          selectedBusiness?.tier === 'vip'
            ? 'border-yellow-300 bg-gradient-to-br from-yellow-50 to-white shadow-sm'
            : selectedBusiness?.tier === 'paid'
            ? 'border-blue-200 bg-blue-50/30'
            : 'border-gray-200 bg-white'
        }`}>
          {selectedBusiness && (
            <div>
              {/* VIP/유료 등록 업체만 이미지 표시 */}
              {selectedBusiness.isMemberBusiness && (selectedBusiness.tier === 'vip' || selectedBusiness.tier === 'paid') && (
                <div className="mb-2 rounded-md overflow-hidden relative">
                  <ImageWithFallback 
                    src={selectedBusiness.imageUrl}
                    alt={selectedBusiness.name}
                    className="w-full h-20 object-cover"
                  />
                  {selectedBusiness.tier === 'vip' && (
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-yellow-400 text-yellow-900 text-[10px] font-bold rounded shadow">
                      👑 VIP
                    </span>
                  )}
                  {selectedBusiness.tier === 'paid' && (
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-blue-500 text-white text-[10px] font-bold rounded shadow">
                      ⭐ 유료
                    </span>
                  )}
                </div>
              )}

              {/* 업체 기본 정보 */}
              <div className="mb-2">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-gray-900 truncate flex-1">{selectedBusiness.name}</h3>
                  <span className="inline-block px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[10px] rounded shrink-0">
                    {selectedBusiness.category}
                  </span>
                </div>

                {selectedBusiness.description && (
                  <p className="text-[11px] text-gray-500 leading-snug line-clamp-2">
                    {selectedBusiness.description}
                  </p>
                )}
              </div>

              {/* 주요 특징 - 인라인으로 압축 (유료/VIP만) */}
              {(selectedBusiness.tier === 'vip' || selectedBusiness.tier === 'paid') && selectedBusiness.features && selectedBusiness.features.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {selectedBusiness.features.slice(0, 3).map((feature: string, idx: number) => (
                    <span key={idx} className="text-[10px] text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">
                      {feature}
                    </span>
                  ))}
                </div>
              )}

              {/* 연락처 및 운영시간 */}
              <div className="space-y-1 pt-2 border-t border-gray-100">
                {selectedBusiness.address && (
                  <div className="flex items-center text-[11px] text-gray-600">
                    <MapPin className="w-3 h-3 mr-1 text-gray-400 flex-shrink-0" />
                    <span className="truncate">{selectedBusiness.address}</span>
                  </div>
                )}
                {selectedBusiness.phone && (
                  <div className="flex items-center text-[11px] text-gray-600">
                    <Phone className="w-3 h-3 mr-1 text-gray-400 flex-shrink-0" />
                    <span>{selectedBusiness.phone}</span>
                  </div>
                )}
                {selectedBusiness.hours && (
                  <div className="flex items-center text-[11px] text-gray-600">
                    <Clock className="w-3 h-3 mr-1 text-gray-400 flex-shrink-0" />
                    <span>{selectedBusiness.hours}</span>
                  </div>
                )}
              </div>

              {/* 액션 버튼 */}
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <Button 
                  onClick={() => {
                    alert(`WeChat으로 ${selectedBusiness.name}에 연락하세요.\\n전화번호: ${selectedBusiness.phone}`);
                  }}
                  className="bg-green-600 hover:bg-green-700 text-white text-[11px] py-1 h-7"
                >
                  WeChat
                </Button>
                <Button 
                  onClick={() => {
                    setSelectedBusinessForDetail(selectedBusiness);
                    setDetailModalOpen(true);
                  }}
                  variant="outline" 
                  className="text-[11px] py-1 h-7"
                >
                  상세보기
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-4 pt-3 border-t border-gray-200">
        <button 
          onClick={onMoreClick}
          className="w-full text-sm text-gray-500 hover:text-gray-700 text-center"
        >
          더 많은 업체 보기 &gt;
        </button>
      </div>

      {/* 상세보기 모달 */}
      {detailModalOpen && selectedBusinessForDetail && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setDetailModalOpen(false)}>
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto m-4" onClick={(e) => e.stopPropagation()}>
            {/* 모달 헤더 */}
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">{selectedBusinessForDetail.name}</h2>
              <button 
                onClick={() => setDetailModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl"
              >
                ×
              </button>
            </div>

            {/* 모달 내용 */}
            <div className="p-6">
              {/* 업체 이미지 또는 동영상 */}
              <div className="mb-6 rounded-lg overflow-hidden">
                {selectedBusinessForDetail.videoUrl ? (
                  <iframe
                    src={selectedBusinessForDetail.videoUrl}
                    className="w-full h-64 md:h-96"
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    title={selectedBusinessForDetail.name}
                  />
                ) : (
                  <ImageWithFallback 
                    src={selectedBusinessForDetail.imageUrl}
                    alt={selectedBusinessForDetail.name}
                    className="w-full h-64 object-cover"
                  />
                )}
              </div>

              {/* 카테고리 */}
              <div className="mb-4">
                <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 text-sm rounded-full">
                  {selectedBusinessForDetail.category}
                </span>
              </div>

              {/* 상세 설명 */}
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-gray-900 mb-2">업체 소개</h3>
                <p className="text-sm text-gray-700 leading-relaxed">
                  {selectedBusinessForDetail.description}
                </p>
              </div>

              {/* 주요 서비스 */}
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">주요 서비스</h3>
                <div className="grid grid-cols-2 gap-2">
                  {selectedBusinessForDetail.features?.map((feature: string, idx: number) => (
                    <div key={idx} className="flex items-center text-sm text-gray-700">
                      <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                      {feature}
                    </div>
                  ))}
                </div>
              </div>

              {/* 주소 및 찾아가기 */}
              <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">위치 정보</h3>
                
                <div className="space-y-2">
                  <div className="flex items-start">
                    <MapPin className="w-4 h-4 mr-2 text-gray-500 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm text-gray-700">{selectedBusinessForDetail.address}</p>
                      <p className="text-sm text-gray-500 mt-1">{selectedBusinessForDetail.chineseAddress}</p>
                    </div>
                  </div>
                  
                  <Button 
                    onClick={() => {
                      const baiduMapUrl = `https://map.baidu.com/search/${encodeURIComponent(selectedBusinessForDetail.chineseAddress)}`;
                      window.open(baiduMapUrl, '_blank');
                    }}
                    className="w-full mt-2 bg-blue-600 hover:bg-blue-700 text-white text-sm"
                  >
                    <MapPin className="w-4 h-4 mr-2" />
                    바이두 지도에서 찾아가기
                  </Button>
                </div>
              </div>

              {/* 연락처 */}
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-gray-900 mb-2">연락처</h3>
                <div className="flex items-center text-sm text-gray-700 mb-2">
                  <Phone className="w-4 h-4 mr-2 text-gray-500" />
                  <span>{selectedBusinessForDetail.phone}</span>
                </div>
              </div>

              {/* 운영시간 */}
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-gray-900 mb-2">운영시간</h3>
                <div className="flex items-center text-sm text-gray-700">
                  <Clock className="w-4 h-4 mr-2 text-gray-500" />
                  <span>{selectedBusinessForDetail.hours}</span>
                  {selectedBusinessForDetail.isOpen && (
                    <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                      영업중
                    </span>
                  )}
                </div>
              </div>

              {/* WeChat 버튼 */}
              <Button 
                onClick={() => {
                  alert(`WeChat으로 ${selectedBusinessForDetail.name}에 연락하세요.\\n전화번호: ${selectedBusinessForDetail.phone}`);
                }}
                className="w-full bg-green-600 hover:bg-green-700 text-white"
              >
                WeChat으로 연락하기
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}