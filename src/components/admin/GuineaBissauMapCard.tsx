import { useState } from 'react';
import { MapPin, ZoomIn, ZoomOut, Maximize2, X, Eye } from 'lucide-react';
import type { AdminParagemRow, CityInfo } from '../../types.ts';
import { StatusTag } from '../StatusTag.tsx';

interface GuineaBissauMapCardProps {
  paragens: AdminParagemRow[];
  cities: CityInfo[];
  onOpenParagem: (id: string) => void;
}

// Project Guinea-Bissau geographic bounding box (approx lat 10.8..12.7, lng -16.8..-13.6)
function projectCoords(lat: number, lng: number): { x: number; y: number } {
  const minLng = -16.85;
  const maxLng = -13.6;
  const minLat = 10.85;
  const maxLat = 12.72;
  const x = ((lng - minLng) / (maxLng - minLng)) * 100;
  const y = (1 - (lat - minLat) / (maxLat - minLat)) * 100;
  return {
    x: Math.min(92, Math.max(8, x)),
    y: Math.min(88, Math.max(12, y)),
  };
}

export function GuineaBissauMapCard({
  paragens,
  cities,
  onOpenParagem,
}: GuineaBissauMapCardProps) {
  const [cityFilter, setCityFilter] = useState('');
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);

  const cityMap = new Map(cities.map((c) => [c.name, c]));

  const filteredParagens = paragens.filter((p) => {
    const locCity = p.cidade_origem ?? 'Bissau';
    return !cityFilter || locCity === cityFilter;
  });

  const locatedParagens: Array<{ paragem: AdminParagemRow; lat: number; lng: number; city: string }> =
    [];
  const unlocatedParagens: AdminParagemRow[] = [];

  for (const p of filteredParagens) {
    const locCity = p.cidade_origem ?? 'Bissau';
    const cityInfo = cityMap.get(locCity);
    if (cityInfo && cityInfo.lat !== null && cityInfo.lng !== null) {
      locatedParagens.push({
        paragem: p,
        lat: cityInfo.lat,
        lng: cityInfo.lng,
        city: locCity,
      });
    } else {
      unlocatedParagens.push(p);
    }
  }

  // Group markers by city with subtle deterministic spiral offset so multiple paragens in same city don't hide one another
  const groupedByCity = new Map<string, typeof locatedParagens>();
  for (const item of locatedParagens) {
    const list = groupedByCity.get(item.city) ?? [];
    list.push(item);
    groupedByCity.set(item.city, list);
  }

  const activeCityParagens = selectedCity ? groupedByCity.get(selectedCity) ?? [] : [];

  const renderMapViewport = (heightClass: string) => (
    <div
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-emerald-100 bg-[#CBE8FA] select-none`}
    >
      {/* Interactive SVG Map of Guinea-Bissau */}
      <div
        className="w-full h-full transition-transform duration-200 origin-center"
        style={{ transform: `scale(${zoom})` }}
      >
        <svg
          viewBox="0 0 400 220"
          className="w-full h-full"
          preserveAspectRatio="xMidYMid slice"
          aria-label="Mapa geográfico da Guiné-Bissau"
        >
          {/* Atlantic Ocean backdrop */}
          <rect width="400" height="220" fill="#BFE2F7" />
          {/* Bijagós Islands silhouette */}
          <circle cx="72" cy="148" r="7" fill="#BCE39E" stroke="#6FB659" strokeWidth="1" />
          <circle cx="88" cy="164" r="9" fill="#BCE39E" stroke="#6FB659" strokeWidth="1" />
          <circle cx="105" cy="153" r="6" fill="#BCE39E" stroke="#6FB659" strokeWidth="1" />
          <circle cx="64" cy="168" r="5" fill="#BCE39E" stroke="#6FB659" strokeWidth="1" />

          {/* Guinea-Bissau mainland polygon */}
          <path
            d="M84,64 L132,52 L195,46 L265,44 L348,50 L368,78 L360,126 L325,152 L285,164 L228,176 L176,184 L138,162 L118,142 L95,126 L88,95 Z"
            fill="#C7E8A9"
            stroke="#3B9B4D"
            strokeWidth="2.2"
          />
          {/* Main road corridors Bissau - Bafatá - Gabú */}
          <path
            d="M158,108 Q210,82 268,80 L325,70"
            fill="none"
            stroke="#1F6F3D"
            strokeWidth="1.6"
            strokeDasharray="4 4"
            opacity="0.7"
          />
          <path
            d="M158,108 Q160,78 190,60"
            fill="none"
            stroke="#1F6F3D"
            strokeWidth="1.3"
            strokeDasharray="3 4"
            opacity="0.45"
          />
          {/* Rio Geba waterway */}
          <path
            d="M115,122 Q165,112 225,102"
            fill="none"
            stroke="#7EC8EB"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.8"
          />
        </svg>

        {/* City region markers strictly using real cities with confirmed coordinates */}
        {cities
          .filter((c) => c.lat !== null && c.lng !== null && (!cityFilter || c.name === cityFilter))
          .map((city) => {
            const { x, y } = projectCoords(city.lat!, city.lng!);
            const cityStops = groupedByCity.get(city.name) ?? [];
            const isSelected = selectedCity === city.name;
            return (
              <button
                key={city.name}
                type="button"
                onClick={() => setSelectedCity(isSelected ? null : city.name)}
                style={{ left: `${x}%`, top: `${y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus:outline-none"
                title={`${city.name}: ${cityStops.length} paragem(ns)`}
              >
                <div
                  className={`flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold shadow-md transition-all ${
                    isSelected
                      ? 'bg-[#045E28] text-white ring-2 ring-[#FCD116]'
                      : cityStops.length > 0
                        ? 'bg-[#0B7A37] text-white hover:bg-[#045E28]'
                        : 'bg-white/95 text-gray-800 border border-gray-300'
                  }`}
                >
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>{city.name}</span>
                  <span className="font-mono tabular-nums opacity-90">({cityStops.length})</span>
                </div>
              </button>
            );
          })}
      </div>

      {/* Zoom Controls */}
      <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 z-10">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
          className="w-7 h-7 rounded-lg bg-white/95 border border-gray-200 text-gray-700 flex items-center justify-center shadow-xs hover:bg-white cursor-pointer"
          aria-label="Aproximar mapa"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.15).toFixed(2))))}
          className="w-7 h-7 rounded-lg bg-white/95 border border-gray-200 text-gray-700 flex items-center justify-center shadow-xs hover:bg-white cursor-pointer"
          aria-label="Afastar mapa"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-[#0B7A37] shrink-0" />
            <h2 className="text-sm font-bold text-gray-900 truncate">Mapa das Paragens</h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setSelectedCity(e.target.value || null);
              }}
              aria-label="Filtrar mapa por cidade"
              className="text-xs bg-[#F8FAF9] border border-gray-200 rounded-lg px-2 py-1 text-gray-700"
            >
              <option value="">Todas</option>
              {cities.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="px-2.5 py-1 rounded-lg bg-[#0B7A37] text-white text-xs font-semibold hover:bg-[#045E28] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Ver Mapa</span>
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {renderMapViewport('h-44')}

        {selectedCity && (
          <div className="bg-[#F8FAF9] border border-gray-200 rounded-xl p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#064E23]">
              <span>Paragens em {selectedCity}</span>
              <button
                type="button"
                onClick={() => setSelectedCity(null)}
                className="text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {activeCityParagens.length === 0 ? (
              <p className="text-xs text-gray-500">Nenhuma paragem ativa registada nesta cidade.</p>
            ) : (
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {activeCityParagens.map(({ paragem }) => (
                  <div
                    key={paragem.id}
                    className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-gray-100 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-gray-900 truncate block">
                        {paragem.nome}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {paragem.cidade_origem ?? 'Bissau'} → {paragem.cidade_destino}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusTag value={paragem.status} />
                      <button
                        type="button"
                        onClick={() => onOpenParagem(paragem.id)}
                        className="p-1 text-[#0B7A37] hover:bg-emerald-50 rounded cursor-pointer"
                        title="Abrir detalhes"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {unlocatedParagens.length > 0 && (
          <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
            {unlocatedParagens.length} paragem(ns) sem coordenadas geográficas confirmadas (
            {unlocatedParagens.map((p) => p.nome).join(', ')}).
          </div>
        )}
      </div>

      {expanded && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-5 sm:p-6 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#064E23]">
                  Mapa Geográfico das Paragens — Guiné-Bissau
                </h3>
                <p className="text-xs text-gray-500">
                  Clique numa cidade para consultar as paragens confirmadas e abrir detalhes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {renderMapViewport('h-80 sm:h-96')}

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {locatedParagens.map(({ paragem, city }) => (
                <button
                  key={paragem.id}
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onOpenParagem(paragem.id);
                  }}
                  className="text-left p-3 rounded-xl border border-gray-200 hover:border-[#0B7A37] hover:bg-emerald-50/30 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-gray-900 truncate">{paragem.nome}</span>
                    <StatusTag value={paragem.status} />
                  </div>
                  <p className="text-xs text-gray-600">
                    Local: {city} → {paragem.cidade_destino}
                  </p>
                  <p className="text-[11px] font-mono text-gray-500">{paragem.telefone}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
