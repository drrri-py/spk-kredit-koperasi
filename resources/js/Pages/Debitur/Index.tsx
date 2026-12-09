import React, { useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';

interface KriteriaDetail {
    id: number;
    kriteria: {
        kode: string;
        nama_kriteria: string;
    };
    nilai_skor: number;
}

interface SawResult {
    nilai_preferensi: number;
    ranking: number;
    status_kelayakan: string;
    rekomendasi_plafon: number;
}

interface DebiturDocument {
    id: number;
    jenis_dokumen: string;
    file_path: string;
}

interface Debitur {
    id: number;
    no_anggota: string;
    nama_lengkap: string;
    nik?: string;
    unit_kerja?: string;
    alamat: string;
    telepon: string;
    nominal_pengajuan: number;
    tenor_bulan: number;
    status_verifikasi: string;
    catatan_penolakan?: string | null;
    status_pelunasan: 'belum_lunas' | 'lunas';
    saw_result?: SawResult | null;
    penilaian_details?: KriteriaDetail[];
    documents?: DebiturDocument[];
}

interface Props {
    debiturs: Debitur[];
}

export default function DebiturIndex({ debiturs }: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState<'semua' | 'menunggu' | 'selesai' | 'lunas'>('semua');
    const [selectedDebitur, setSelectedDebitur] = useState<Debitur | null>(null);
    const [showRejectInput, setShowRejectInput] = useState(false);
    const [rejectNote, setRejectNote] = useState('');
    const [rejectError, setRejectError] = useState('');
    const [verifying, setVerifying] = useState(false);
    const { flash } = usePage<PageProps<{ flash?: { success?: string; error?: string } }>>().props;

    const formatRupiah = (val: number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(val);
    };

    const isMenungguDebitur = (d: Debitur) =>
        d.status_verifikasi === 'menunggu_penilaian' ||
        (d.status_verifikasi === 'diverifikasi' && !d.saw_result);

    const countMenunggu = debiturs.filter(isMenungguDebitur).length;
    const countSelesai = debiturs.filter(
        (d) => d.status_verifikasi === 'diverifikasi' && Boolean(d.saw_result)
    ).length;
    const countLunas = debiturs.filter((d) => d.status_pelunasan === 'lunas').length;

    const filteredDebiturs = debiturs.filter((d) => {
        const isMenunggu = isMenungguDebitur(d);

        if (filterStatus === 'menunggu' && !isMenunggu) return false;
        if (filterStatus === 'selesai' && !(d.status_verifikasi === 'diverifikasi' && d.saw_result)) return false;
        if (filterStatus === 'lunas' && d.status_pelunasan !== 'lunas') return false;

        const query = searchQuery.toLowerCase();
        return (
            d.nama_lengkap.toLowerCase().includes(query) ||
            d.no_anggota.toLowerCase().includes(query) ||
            (d.unit_kerja && d.unit_kerja.toLowerCase().includes(query))
        );
    });

    const handleDelete = (id: number, nama: string) => {
        if (confirm(`Hapus permanen berkas permohonan debitur: "${nama}"? Data penilaian dan hasil kalkulasi SAW terkait akan turut dihapus.`)) {
            router.delete(`/debitur/${id}`);
        }
    };

    const openDocumentModal = (debitur: Debitur) => {
        setSelectedDebitur(debitur);
        setShowRejectInput(false);
        setRejectNote(debitur.catatan_penolakan || '');
        setRejectError('');
    };

    const closeDocumentModal = () => {
        setSelectedDebitur(null);
        setShowRejectInput(false);
        setRejectNote('');
        setRejectError('');
    };

    const handleVerify = (status: 'diverifikasi' | 'ditolak') => {
        if (!selectedDebitur) return;
        if (status === 'ditolak' && !rejectNote.trim()) {
            setRejectError('Catatan penolakan wajib diisi.');
            return;
        }

        setVerifying(true);
        router.patch(
            route('debitur.verifikasi', selectedDebitur.id),
            {
                status_verifikasi: status,
                catatan_penolakan: status === 'ditolak' ? rejectNote.trim() : null,
            },
            {
                preserveScroll: true,
                onSuccess: () => closeDocumentModal(),
                onFinish: () => setVerifying(false),
            }
        );
    };

    const handleTogglePelunasan = (debitur: Debitur) => {
        const isLunas = debitur.status_pelunasan === 'lunas';
        const msg = isLunas
            ? `Kembalikan status pinjaman "${debitur.nama_lengkap}" menjadi BELUM LUNAS?`
            : `Tandai pinjaman "${debitur.nama_lengkap}" sebagai LUNAS? Anggota akan dapat mengajukan pinjaman baru.`;
        if (confirm(msg)) {
            router.patch(route('debitur.pelunasan', debitur.id), {}, { preserveScroll: true });
        }
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h1 className="text-base font-bold text-slate-900">Daftar Berkas Permohonan Debitur</h1>
                        <p className="text-xs text-slate-500">
                            Kelola data permohonan pinjaman anggota dan verifikasi parameter kelayakan kredit
                        </p>
                    </div>
                    <Link
                        href="/debitur/tambah"
                        className="inline-flex items-center px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded transition"
                    >
                        + Registrasi Debitur Baru
                    </Link>
                </div>
            }
        >
            <Head title="Daftar Berkas Debitur - Petugas Analis" />

            <div className="space-y-4 max-w-7xl mx-auto">
                {flash?.success && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded text-xs font-medium">
                        {flash.success}
                    </div>
                )}

                {/* Kontrol Penyaringan Data */}
                <div className="bg-white p-3.5 border border-slate-200 rounded flex flex-col md:flex-row items-center justify-between gap-3">
                    {/* Tab Status Berkas */}
                    <div className="flex items-center space-x-1.5 w-full md:w-auto">
                        <button
                            onClick={() => setFilterStatus('semua')}
                            className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                                filterStatus === 'semua'
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Semua Berkas ({debiturs.length})
                        </button>

                        <button
                            onClick={() => setFilterStatus('menunggu')}
                            className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                                filterStatus === 'menunggu'
                                    ? 'bg-amber-800 text-white'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                            }`}
                        >
                            Menunggu Penilaian ({countMenunggu})
                        </button>

                        <button
                            onClick={() => setFilterStatus('selesai')}
                            className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                                filterStatus === 'selesai'
                                    ? 'bg-emerald-800 text-white'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                            }`}
                        >
                            Selesai Dinilai ({countSelesai})
                        </button>

                        <button
                            onClick={() => setFilterStatus('lunas')}
                            className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                                filterStatus === 'lunas'
                                    ? 'bg-indigo-700 text-white'
                                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100'
                            }`}
                        >
                            Lunas ({countLunas})
                        </button>
                    </div>

                    {/* Kolom Pencarian */}
                    <div className="w-full md:w-72">
                        <input
                            type="text"
                            placeholder="Cari nama, no. anggota, atau divisi..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full text-xs rounded border-slate-300 focus:border-slate-800 focus:ring-slate-800 py-1.5 px-3"
                        />
                    </div>
                </div>

                {/* Tabel Data Debitur */}
                <div className="bg-white border border-slate-200 rounded overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
                                <tr>
                                    <th className="py-3 px-4">Identitas Anggota</th>
                                    <th className="py-3 px-4">Unit Kerja</th>
                                    <th className="py-3 px-4">Nominal Permohonan</th>
                                    <th className="py-3 px-4">Status Berkas</th>
                                    <th className="py-3 px-4">Hasil SPK SAW</th>
                                    <th className="py-3 px-4 text-center">Aksi Analis</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 text-slate-700">
                                {filteredDebiturs.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-slate-400">
                                            Tidak ditemukan data permohonan debitur pada kategori ini.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredDebiturs.map((debitur) => {
                                        const isReadyToScore =
                                            debitur.status_verifikasi === 'diverifikasi' && !debitur.saw_result;
                                        const isMenunggu = isMenungguDebitur(debitur);

                                        return (
                                            <tr key={debitur.id} className="hover:bg-slate-50/80 transition">
                                                <td className="py-3 px-4">
                                                    <p className="font-semibold text-slate-900 text-xs">
                                                        {debitur.nama_lengkap}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                                        {debitur.no_anggota} | Telp: {debitur.telepon}
                                                    </p>
                                                </td>

                                                <td className="py-3 px-4 text-slate-600 font-medium">
                                                    {debitur.unit_kerja || 'Karyawan'}
                                                </td>

                                                <td className="py-3 px-4">
                                                    <p className="font-semibold text-slate-900">
                                                        {formatRupiah(debitur.nominal_pengajuan)}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500">
                                                        Tenor: {debitur.tenor_bulan} Bulan
                                                    </p>
                                                </td>

                                                <td className="py-3 px-4 space-y-1">
                                                    {debitur.status_verifikasi === 'ditolak' ? (
                                                        <div>
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
                                                                Ditolak
                                                            </span>
                                                            {debitur.catatan_penolakan && (
                                                                <p className="text-[10px] text-red-600 mt-0.5 max-w-[180px]">
                                                                    {debitur.catatan_penolakan}
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : debitur.status_verifikasi === 'diverifikasi' ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                            Diverifikasi
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                                            Menunggu Verifikasi
                                                        </span>
                                                    )}
                                                    <div>
                                                        {debitur.status_pelunasan === 'lunas' ? (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                                LUNAS
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                                                Belum Lunas
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="py-3 px-4">
                                                    {debitur.saw_result ? (
                                                        <div>
                                                            <span
                                                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                                    debitur.saw_result.status_kelayakan === 'LAYAK'
                                                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                                                        : debitur.saw_result.status_kelayakan === 'DIPERTIMBANGKAN'
                                                                        ? 'bg-amber-50 text-amber-800 border border-amber-300'
                                                                        : 'bg-red-50 text-red-800 border border-red-300'
                                                                }`}
                                                            >
                                                                {debitur.saw_result.status_kelayakan}
                                                            </span>
                                                            <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                                                                V = {Number(debitur.saw_result.nilai_preferensi).toFixed(4)} (Peringkat #{debitur.saw_result.ranking})
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-400 italic">
                                                            Belum dinilai
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="py-3 px-4 text-center">
                                                    <div className="flex items-center justify-center flex-wrap gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openDocumentModal(debitur)}
                                                            className="px-2.5 py-1 rounded text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 transition"
                                                        >
                                                            Lihat Berkas ({debitur.documents?.length || 0})
                                                        </button>
                                                        <Link
                                                            href={`/debitur/${debitur.id}/edit`}
                                                            className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                                                                isReadyToScore
                                                                    ? 'bg-slate-900 hover:bg-slate-800 text-white'
                                                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                                            }`}
                                                        >
                                                            {isReadyToScore ? 'Beri Nilai' : 'Ubah'}
                                                        </Link>
                                                        {!isMenunggu && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleTogglePelunasan(debitur)}
                                                                className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                                                                    debitur.status_pelunasan === 'lunas'
                                                                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                                                        : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                                                                }`}
                                                            >
                                                                {debitur.status_pelunasan === 'lunas' ? 'Batal Lunas' : 'Tandai Lunas'}
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => handleDelete(debitur.id, debitur.nama_lengkap)}
                                                            className="px-2 py-1 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded text-xs font-medium transition"
                                                            title="Hapus berkas"
                                                        >
                                                            Hapus
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal Pratinjau Dokumen & Verifikasi Berkas */}
            {selectedDebitur && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-lg border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">
                                    Pratinjau & Verifikasi Berkas Pemohon
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {selectedDebitur.nama_lengkap} ({selectedDebitur.no_anggota})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeDocumentModal}
                                className="text-slate-400 hover:text-slate-700 text-sm font-bold px-2 py-1"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4">
                            {!selectedDebitur.documents || selectedDebitur.documents.length === 0 ? (
                                <div className="p-6 text-center bg-slate-50 border border-slate-200 rounded text-xs text-slate-500">
                                    Pemohon belum melampirkan berkas dokumen digital.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {selectedDebitur.documents.map((doc) => {
                                        const fileUrl = `/storage/${doc.file_path}`;
                                        const isImage = /\.(jpg|jpeg|png)$/i.test(doc.file_path);
                                        return (
                                            <div
                                                key={doc.id}
                                                className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-slate-800">
                                                        {doc.jenis_dokumen}
                                                    </span>
                                                    <a
                                                        href={fileUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-[11px] font-semibold text-indigo-600 hover:underline"
                                                    >
                                                        Buka Tab Baru ↗
                                                    </a>
                                                </div>
                                                {isImage ? (
                                                    <img
                                                        src={fileUrl}
                                                        alt={doc.jenis_dokumen}
                                                        className="w-full h-36 object-cover rounded border border-slate-200 bg-white"
                                                    />
                                                ) : (
                                                    <div className="h-24 flex items-center justify-center bg-white border border-slate-200 rounded text-xs text-slate-600">
                                                        Dokumen PDF — klik "Buka Tab Baru" untuk pratinjau
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {showRejectInput && (
                                <div className="p-3.5 bg-red-50 border border-red-200 rounded space-y-2">
                                    <label className="block text-xs font-semibold text-red-800">
                                        Catatan Penolakan Berkas <span className="text-red-600">*</span>
                                    </label>
                                    <textarea
                                        rows={3}
                                        placeholder="Contoh: Lampiran KTP atau slip gaji buram / tidak terbaca, silakan unggah ulang."
                                        className="w-full text-xs rounded border-red-300 focus:border-red-500 focus:ring-red-500"
                                        value={rejectNote}
                                        onChange={(e) => {
                                            setRejectNote(e.target.value);
                                            if (e.target.value.trim()) setRejectError('');
                                        }}
                                    />
                                    {rejectError && (
                                        <p className="text-xs text-red-700 font-medium">{rejectError}</p>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={closeDocumentModal}
                                className="px-3.5 py-1.5 rounded text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-100"
                            >
                                Tutup
                            </button>
                            <div className="flex items-center space-x-2">
                                {!showRejectInput ? (
                                    <button
                                        type="button"
                                        disabled={verifying}
                                        onClick={() => setShowRejectInput(true)}
                                        className="px-3.5 py-1.5 rounded text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 transition"
                                    >
                                        Tolak Berkas
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        disabled={verifying}
                                        onClick={() => handleVerify('ditolak')}
                                        className="px-3.5 py-1.5 rounded text-xs font-semibold text-white bg-red-600 hover:bg-red-700 transition disabled:opacity-50"
                                    >
                                        {verifying ? 'Memproses...' : 'Konfirmasi Tolak Berkas'}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    disabled={verifying}
                                    onClick={() => handleVerify('diverifikasi')}
                                    className="px-4 py-1.5 rounded text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition disabled:opacity-50"
                                >
                                    {verifying ? 'Memproses...' : 'Verifikasi Berkas'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}