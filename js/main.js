document.addEventListener('DOMContentLoaded', () => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toast = msg => {
    let t = $('.toast') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'toast' }));
    t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2200);
  };

  // Grafik batang dari atribut data-values
  $$('[data-values]').forEach(c => {
    const v = c.dataset.values.split(',').map(Number), max = Math.max(...v);
    v.forEach((n, i) => {
      const b = Object.assign(document.createElement('div'), { className: 'bar ' + (c.dataset.cls || '') });
      b.dataset.v = n; if (c.dataset.hi == i) b.classList.add('hi');
      c.appendChild(b); setTimeout(() => b.style.height = (n / max * 100) + '%', 50);
    });
  });

  // Halaman Data Produk (CRUD + Filter + Pagination)
  const produkModal = $('#produkModal');
  const produkTabel = $('#tabel[data-produk-table]');
  if (produkModal && produkTabel) {
    const STORAGE_KEY = 'shamila_produk_v1';
    const PAGE_SIZE = 5;
    const DEFAULT_PRODUCTS = [
      { id: 1, nama: 'Sambal Bawang Pedas Gila', kategori: 'Sambal Bawang', harga: 25000, stok: 120, status: 'Aktif', foto: '' },
      { id: 2, nama: 'Sambal Ijo Khas Padang', kategori: 'Sambal Ijo', harga: 23000, stok: 85, status: 'Aktif', foto: '' },
      { id: 3, nama: 'Sambal Terasi Aroma Segar', kategori: 'Sambal Terasi', harga: 27000, stok: 0, status: 'Stok Habis', foto: '' },
      { id: 4, nama: 'Sambal Matah Segar Bali', kategori: 'Sambal Matah', harga: 26000, stok: 92, status: 'Aktif', foto: '' },
      { id: 5, nama: 'Sambal Cumi Asin Gurih', kategori: 'Sambal Cumi', harga: 30000, stok: 64, status: 'Aktif', foto: '' },
      { id: 6, nama: 'Sambal Bawang Ekstra Pedas', kategori: 'Sambal Bawang', harga: 26000, stok: 40, status: 'Aktif', foto: '' },
      { id: 7, nama: 'Sambal Ijo Teri Medan', kategori: 'Sambal Ijo', harga: 28000, stok: 0, status: 'Stok Habis', foto: '' },
      { id: 8, nama: 'Sambal Matah Kecombrang', kategori: 'Sambal Matah', harga: 27500, stok: 55, status: 'Aktif', foto: '' }
    ];

    const loadProducts = () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw !== null) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
      return DEFAULT_PRODUCTS.map(p => ({ ...p }));
    };

    const saveProducts = list => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      } catch (_) {}
    };

    let products = loadProducts();
    let currentPage = 1;
    let currentPhoto = '';
    let pendingDeleteId = null;

    const tbody = $('tbody', produkTabel);
    const cariInput = $('#cari');
    const topCariInput = $('#topCari');
    const filterSelect = $('#filter');
    const emptyBox = $('.empty');
    const pagerInfo = $('#pagerInfo');
    const pagesWrap = $('#produkPages');

    const modalTitle = $('#produkModalTitle');
    const produkForm = $('#produkForm');
    const idInput = $('#produkId');
    const namaInput = $('#produkNama');
    const kategoriInput = $('#produkKategori');
    const hargaInput = $('#produkHarga');
    const stokInput = $('#produkStok');
    const statusInput = $('#produkStatus');
    const formErr = $('#produkFormErr');
    const btnSimpan = $('#btnSimpanProduk');
    const fotoPreview = $('#produkFotoPreview');
    const fotoInput = $('#produkFotoInput');
    const btnPilihFoto = $('#btnPilihFoto');
    const btnHapusFoto = $('#btnHapusFoto');

    const hapusModal = $('#hapusModal');
    const hapusNama = $('#hapusNama');

    const PLACEHOLDER_ICON = `<svg class="i" viewBox="0 0 24 24" style="width:20px;height:20px"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>`;

    const formatRupiah = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

    const badgeClass = status => {
      if (status === 'Aktif') return 'b-aktif';
      if (status === 'Stok Habis') return 'b-batal';
      return 'b-nonaktif';
    };

    const setPhotoPreview = src => {
      currentPhoto = src || '';
      if (currentPhoto) {
        fotoPreview.innerHTML = '';
        const img = document.createElement('img');
        img.src = currentPhoto;
        img.alt = 'Preview foto produk';
        fotoPreview.appendChild(img);
        btnHapusFoto.hidden = false;
      } else {
        fotoPreview.innerHTML = PLACEHOLDER_ICON;
        btnHapusFoto.hidden = true;
      }
    };

    const showErr = msg => {
      if (!msg) {
        formErr.style.display = 'none';
        formErr.textContent = '';
        return;
      }
      formErr.textContent = msg;
      formErr.style.display = 'block';
    };

    const getFiltered = () => {
      const q = (cariInput?.value || '').trim().toLowerCase();
      const kat = filterSelect?.value || '';
      return products.filter(p => {
        const matchQ = !q || p.nama.toLowerCase().includes(q) || p.kategori.toLowerCase().includes(q);
        const matchKat = !kat || p.kategori === kat;
        return matchQ && matchKat;
      });
    };

    const renderTable = () => {
      const filtered = getFiltered();
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      if (currentPage < 1) currentPage = 1;

      const startIdx = (currentPage - 1) * PAGE_SIZE;
      const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

      tbody.innerHTML = '';
      pageItems.forEach(p => {
        const tr = document.createElement('tr');
        tr.dataset.id = p.id;
        tr.dataset.f = p.kategori;

        const tdFoto = document.createElement('td');
        const thumb = document.createElement('div');
        thumb.className = 'thumb';
        if (p.foto) {
          const img = document.createElement('img');
          img.src = p.foto;
          img.alt = p.nama;
          thumb.appendChild(img);
        } else {
          thumb.innerHTML = PLACEHOLDER_ICON;
        }
        tdFoto.appendChild(thumb);

        const tdNama = document.createElement('td');
        const bNama = document.createElement('b');
        bNama.textContent = p.nama;
        tdNama.appendChild(bNama);

        const tdKat = document.createElement('td');
        tdKat.textContent = p.kategori;

        const tdHarga = document.createElement('td');
        const bHarga = document.createElement('b');
        bHarga.textContent = formatRupiah(p.harga);
        tdHarga.appendChild(bHarga);

        const tdStok = document.createElement('td');
        if (Number(p.stok) === 0) tdStok.className = 'stok0';
        tdStok.textContent = `${Number(p.stok)} pcs`;

        const tdStatus = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = `badge ${badgeClass(p.status)}`;
        badge.textContent = p.status;
        tdStatus.appendChild(badge);

        const tdAksi = document.createElement('td');
        const act = document.createElement('div');
        act.className = 'act';
        const btnEdit = document.createElement('button');
        btnEdit.className = 'chip';
        btnEdit.type = 'button';
        btnEdit.dataset.edit = '';
        btnEdit.textContent = 'Edit';
        const btnHapus = document.createElement('button');
        btnHapus.className = 'chip del';
        btnHapus.type = 'button';
        btnHapus.dataset.hapus = '';
        btnHapus.textContent = 'Hapus';
        act.append(btnEdit, btnHapus);
        tdAksi.appendChild(act);

        tr.append(tdFoto, tdNama, tdKat, tdHarga, tdStok, tdStatus, tdAksi);
        tbody.appendChild(tr);
      });

      if (emptyBox) emptyBox.style.display = total ? 'none' : 'block';

      if (pagerInfo) {
        if (total === 0) {
          pagerInfo.textContent = 'Menampilkan 0 dari 0 produk';
        } else {
          const from = startIdx + 1;
          const to = startIdx + pageItems.length;
          pagerInfo.textContent = `Menampilkan ${from}-${to} dari ${total} produk`;
        }
      }

      if (pagesWrap) {
        pagesWrap.innerHTML = '';
        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.textContent = 'Sebelumnya';
        prevBtn.disabled = total === 0 || currentPage <= 1;
        prevBtn.addEventListener('click', () => {
          if (currentPage > 1) { currentPage--; renderTable(); }
        });
        pagesWrap.appendChild(prevBtn);

        const countPages = total === 0 ? 1 : totalPages;
        for (let i = 1; i <= countPages; i++) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = String(i);
          if (i === currentPage && total > 0) b.classList.add('on');
          if (total === 0) b.disabled = true;
          b.addEventListener('click', () => {
            currentPage = i;
            renderTable();
          });
          pagesWrap.appendChild(b);
        }

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.textContent = 'Selanjutnya';
        nextBtn.disabled = total === 0 || currentPage >= totalPages;
        nextBtn.addEventListener('click', () => {
          if (currentPage < totalPages) { currentPage++; renderTable(); }
        });
        pagesWrap.appendChild(nextBtn);
      }
    };

    const openProdukModal = (mode, product = null) => {
      showErr('');
      produkForm.reset();
      fotoInput.value = '';
      if (mode === 'edit' && product) {
        modalTitle.textContent = 'Edit Produk';
        btnSimpan.textContent = 'Simpan Perubahan';
        idInput.value = String(product.id);
        namaInput.value = product.nama;
        kategoriInput.value = product.kategori;
        hargaInput.value = product.harga;
        stokInput.value = product.stok;
        statusInput.value = product.status;
        setPhotoPreview(product.foto);
      } else {
        modalTitle.textContent = 'Tambah Produk';
        btnSimpan.textContent = 'Simpan Produk';
        idInput.value = '';
        statusInput.value = 'Aktif';
        setPhotoPreview('');
      }
      produkModal.classList.add('open');
      setTimeout(() => namaInput.focus(), 30);
    };

    const closeProdukModal = () => {
      produkModal.classList.remove('open');
      showErr('');
    };

    const openHapusModal = product => {
      pendingDeleteId = product.id;
      hapusNama.textContent = `"${product.nama}"`;
      hapusModal.classList.add('open');
    };

    const closeHapusModal = () => {
      pendingDeleteId = null;
      hapusModal.classList.remove('open');
    };

    // Sinkronisasi pencarian toolbar & topbar
    cariInput?.addEventListener('input', () => {
      if (topCariInput && topCariInput.value !== cariInput.value) topCariInput.value = cariInput.value;
      currentPage = 1;
      renderTable();
    });

    topCariInput?.addEventListener('input', () => {
      if (cariInput && cariInput.value !== topCariInput.value) cariInput.value = topCariInput.value;
      currentPage = 1;
      renderTable();
    });

    filterSelect?.addEventListener('change', () => {
      currentPage = 1;
      renderTable();
    });

    // Tombol Tambah Produk
    $('#btnTambahProduk')?.addEventListener('click', () => openProdukModal('add'));

    // Event delegation tombol Edit & Hapus di tabel
    tbody.addEventListener('click', e => {
      const row = e.target.closest('tr');
      if (!row) return;
      const id = Number(row.dataset.id);
      const product = products.find(p => p.id === id);
      if (!product) return;

      if (e.target.closest('[data-edit]')) {
        openProdukModal('edit', product);
      } else if (e.target.closest('[data-hapus]')) {
        openHapusModal(product);
      }
    });

    // Upload & kompres foto produk
    btnPilihFoto?.addEventListener('click', () => fotoInput.click());
    btnHapusFoto?.addEventListener('click', () => {
      fotoInput.value = '';
      setPhotoPreview('');
    });
    fotoInput?.addEventListener('change', () => {
      const file = fotoInput.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showErr('File harus berupa gambar (JPG, PNG, atau WEBP).');
        fotoInput.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 240;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          try {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            setPhotoPreview(canvas.toDataURL('image/jpeg', 0.85));
          } catch (_) {
            setPhotoPreview(reader.result);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    // Sinkronisasi otomatis stok dan status
    stokInput?.addEventListener('input', () => {
      if (stokInput.value === '') return;
      const s = Number(stokInput.value);
      if (s === 0 && statusInput.value === 'Aktif') {
        statusInput.value = 'Stok Habis';
      } else if (s > 0 && statusInput.value === 'Stok Habis') {
        statusInput.value = 'Aktif';
      }
    });

    // Submit form Tambah / Edit Produk
    produkForm?.addEventListener('submit', e => {
      e.preventDefault();
      const nama = namaInput.value.trim();
      const kategori = kategoriInput.value;
      const harga = Number(hargaInput.value);
      const stokRaw = stokInput.value.trim();
      const stok = Number(stokRaw);
      const status = statusInput.value;

      if (!nama) return showErr('Nama sambal wajib diisi.');
      if (!kategori) return showErr('Kategori wajib dipilih.');
      if (!hargaInput.value || isNaN(harga) || harga <= 0) return showErr('Harga produk harus lebih dari 0.');
      if (stokRaw === '' || isNaN(stok) || stok < 0 || !Number.isInteger(stok)) return showErr('Stok harus berupa angka bulat 0 atau lebih.');
      if (stok === 0 && status === 'Aktif') return showErr('Stok 0 tidak dapat menggunakan status Aktif. Pilih Stok Habis atau Nonaktif.');
      if (stok > 0 && status === 'Stok Habis') return showErr('Jika stok tersedia, ubah status menjadi Aktif atau Nonaktif.');

      const editId = idInput.value ? Number(idInput.value) : null;
      if (editId) {
        const idx = products.findIndex(p => p.id === editId);
        if (idx !== -1) {
          products[idx] = { ...products[idx], nama, kategori, harga, stok, status, foto: currentPhoto };
          saveProducts(products);
          renderTable();
          closeProdukModal();
          toast('Produk berhasil diperbarui');
        }
      } else {
        const nextId = products.length ? Math.max(...products.map(p => p.id)) + 1 : 1;
        products.unshift({ id: nextId, nama, kategori, harga, stok, status, foto: currentPhoto });
        saveProducts(products);
        currentPage = 1;
        renderTable();
        closeProdukModal();
        toast('Produk berhasil ditambahkan');
      }
    });

    // Tutup modal tambah/edit
    $('#btnTutupModal')?.addEventListener('click', closeProdukModal);
    $('#btnBatalProduk')?.addEventListener('click', closeProdukModal);
    produkModal.addEventListener('click', e => {
      if (e.target === produkModal) closeProdukModal();
    });

    // Konfirmasi & tutup modal hapus
    $('#btnKonfirmasiHapus')?.addEventListener('click', () => {
      if (pendingDeleteId === null) return;
      products = products.filter(p => p.id !== pendingDeleteId);
      saveProducts(products);
      closeHapusModal();
      renderTable();
      toast('Produk berhasil dihapus');
    });
    $('#btnTutupHapus')?.addEventListener('click', closeHapusModal);
    $('#btnBatalHapus')?.addEventListener('click', closeHapusModal);
    hapusModal?.addEventListener('click', e => {
      if (e.target === hapusModal) closeHapusModal();
    });

    // Tutup modal dengan tombol Escape
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (produkModal.classList.contains('open')) closeProdukModal();
        if (hapusModal?.classList.contains('open')) closeHapusModal();
      }
    });

    renderTable();
  } else {
    // Pencarian + filter tabel halaman lain (Pesanan, Ulasan, dll)
    const rows = () => $$('tbody tr', $('#tabel') || document);
    const apply = () => {
      const q = ($('#cari')?.value || '').toLowerCase(), f = $('#filter')?.value || '', f2 = $('#filter2')?.value || '';
      let shown = 0;
      rows().forEach(r => {
        const ok = r.textContent.toLowerCase().includes(q) && (!f || r.dataset.f === f) && (!f2 || r.dataset.f2 === f2);
        r.style.display = ok ? '' : 'none'; shown += ok;
      });
      const e = $('.empty'); if (e) e.style.display = shown ? 'none' : 'block';
    };
    ['#cari', '#filter', '#filter2'].forEach(s => $(s)?.addEventListener('input', apply));

    // Hapus ulasan / aksi lainnya
    $$('[data-hapus]').forEach(b => b.addEventListener('click', () => {
      if (confirm('Yakin ingin menghapus data ini?')) { b.closest('tr').remove(); toast('Data berhasil dihapus'); apply(); }
    }));
    $$('[data-edit]').forEach(b => b.addEventListener('click', () => toast('Fitur edit akan segera tersedia')));
    $$('[data-aksi]').forEach(b => b.addEventListener('click', () => toast(b.dataset.aksi)));

    // Pagination
    $$('.pages').forEach(p => p.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || isNaN(b.textContent)) return;
      $$('button', p).forEach(x => x.classList.remove('on')); b.classList.add('on');
    }));
  }

  // Logout
  $$('.logout a').forEach(a => a.addEventListener('click', e => { if (!confirm('Yakin ingin keluar?')) e.preventDefault(); }));

  // Login
  const lb = $('#login');
  if (lb) {
    const u = $('#user'), p = $('#pass'), err = $('.err');
    $('#eye').addEventListener('click', () => p.type = p.type === 'password' ? 'text' : 'password');
    lb.addEventListener('click', e => {
      if (!u.value.trim() || !p.value) { e.preventDefault(); err.style.display = 'block'; err.textContent = 'Email/username dan password wajib diisi.'; }
    });
  }

  // Profil
  const foto = $('#foto');
  if (foto) {
    const file = $('#file'), img = $('#preview'), asal = img.src;
    foto.addEventListener('click', () => file.click());
    file.addEventListener('change', () => { if (file.files[0]) img.src = URL.createObjectURL(file.files[0]); });
    $('#simpan').addEventListener('click', () => {
      const a = $('#pw1').value, b = $('#pw2').value;
      if (a !== b) return toast('Konfirmasi password tidak cocok');
      toast('Perubahan berhasil disimpan');
    });
    $('#batal').addEventListener('click', () => { $$('.pform .field').forEach(f => f.value = f.defaultValue); img.src = asal; toast('Perubahan dibatalkan'); });
  }
});
