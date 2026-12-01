import React, { useState, useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { configuracionService } from '../services/configuracionService';
import { useFilters } from '../hooks/useFilters';
import { useCalculations } from '../hooks/useCalculations';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Header from '../components/Navbar';
import { useToast } from '../components/Toast';
import { LuCalculator } from "react-icons/lu";
import { useCalculator } from '../components/Calculator';
import PageSkeleton from '../components/PageSkeleton';
import PageHeader from '../components/PageHeader';
import KpiRow from '../components/KpiRow';
import CierreChecker from '../components/CierreChecker';
import FondosModal from '../components/FondosModal';
import CierreModal from '../components/CierreModal';
import PresupuestosModal from '../components/PresupuestosModal';
import { calcVencimiento, calcCierreAnterior } from '../utils/cierre';

function MainPage() {
  const addToast = useToast();
  const {
    gastos, mydata, setMydata, loading,
    agregarGasto, editarGasto, eliminarGasto, actualizarEtiquetaGasto,
    actualizarCierre, actualizarFondos, agregarEtiqueta, eliminarEtiqueta,
  } = useData();

  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState('');
  const calc = useCalculator();
  const closeCalc = calc.close;
  const [formData, setFormData] = useState({
    objeto: '', fecha: '', medio: '', cuotas: 1, tipo: 'debito',
    moneda: '', banco: '', cantidad: 1, precio: '', etiqueta: '', color: ''
  });

  const { filteredData, filters, uniqueBanks, uniqueMedios, uniqueEtiquetas, uniqueMonedas } =
    useFilters(gastos, mydata);

  const { totalGastado, bancoMasUsado } =
    useCalculations(gastos, mydata, filteredData);

  const handleSubmit = async (sharedWith = null) => {
    const esFijo = !!formData.isFijo;
    const gasto = {
      isFijo: esFijo,
      objeto: formData.objeto.charAt(0).toUpperCase() + formData.objeto.slice(1),
      fecha: formData.fecha,
      medio: formData.medio,
      // Fijo: 0 = indefinido (mismo criterio que mobile, C-01).
      cuotas: esFijo ? (parseInt(formData.cuotas, 10) || 0) : (formData.tipo === 'debito' ? 1 : Number(formData.cuotas)),
      tipo: formData.medio === 'Efectivo' ? 'debito' : (esFijo ? 'debito' : formData.tipo),
      moneda: formData.moneda,
      banco: formData.banco,
      cantidad: Number(formData.cantidad),
      // Precio unitario: el costo mensual del fijo es precio × cantidad (igual que mobile).
      precio: formData.precio,
    };
    try {
      await agregarGasto(gasto, sharedWith);
      setModalVisible(false);
      setFormData({ objeto: '', fecha: '', medio: '', cuotas: 1, tipo: '', banco: '', cantidad: 1, precio: '', moneda: mydata?.monedaPreferida || 'ARS' });
      addToast('Gasto agregado correctamente', 'success');
    } catch {
      addToast('Error al agregar el gasto', 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await eliminarGasto(formData.id);
      setModalVisible(false);
      addToast('Gasto eliminado', 'success');
    } catch {
      addToast('Error al eliminar el gasto', 'error');
    }
  };

  const handleEdit = async (sharedWith = null) => {
    const gasto = {
      ...formData,
      fecha: formData.fecha.includes('-') ? formData.fecha.split('-').reverse().join('/') : formData.fecha,
      precio: formData.isFijo
        ? String(parseFloat(formData.precio) * parseInt(formData.cantidad || 1, 10))
        : String(parseFloat(formData.precio)),
      compartidoConNombre: formData.compartidoConNombre || null,
    };
    try {
      await editarGasto(formData.id, gasto, sharedWith);
      setModalVisible(false);
      addToast('Gasto actualizado', 'success');
    } catch {
      addToast('Error al editar el gasto', 'error');
    }
  };

  const handleDeleteEtiqueta = async () => {
    try {
      await eliminarEtiqueta(formData.etiqueta);
      setModalVisible(false);
      addToast('Grupo eliminado', 'success');
    } catch {
      addToast('Error al eliminar el grupo', 'error');
    }
  };

  const handleCreateEtiqueta = async () => {
    try {
      await actualizarEtiquetaGasto(formData.id, formData.etiqueta);
      if (formData.color && !mydata.etiquetas?.some(e => e.nombre === formData.etiqueta)) {
        await agregarEtiqueta(formData.etiqueta, formData.color);
      }
      setModalVisible(false);
      addToast('Grupo guardado', 'success');
    } catch {
      addToast('Error al guardar el grupo', 'error');
    }
  };

  const saveItem = async (updatedItem) => {
    await actualizarEtiquetaGasto(updatedItem.id, updatedItem.etiqueta);
  };

  const handleChangeCierre = async (event) => {
    const { value } = event.target;
    const vencimientoFormatted = calcVencimiento(value);
    const cierreAnteriorFormatted = calcCierreAnterior(value);
    try {
      await actualizarCierre(value, vencimientoFormatted, cierreAnteriorFormatted, mydata.vencimiento || vencimientoFormatted);
      setModalVisible(false);
      addToast('Fecha de cierre actualizada', 'success');
    } catch {
      addToast('Error al actualizar el cierre', 'error');
    }
  };

  const handleAgregarFondos = async (event) => {
    try {
      await actualizarFondos(event.target.value);
      setModalVisible(false);
      addToast('Fondos actualizados', 'success');
    } catch {
      addToast('Error al actualizar los fondos', 'error');
    }
  };

  const saveMyData = async (updatedMyData) => {
    setMydata(updatedMyData);
    await configuracionService.actualizar(updatedMyData);
  };

  const openModal = useCallback((type, item = {}, etiqueta = '') => {
    const defaultMoneda = mydata?.monedaPreferida || 'ARS';
    const isFijoDefault = type === 'repetitivo';
    const normalizedType = type === 'repetitivo' ? 'nuevo' : type;
    const defaultBanco = (normalizedType === 'nuevo' && bancoMasUsado && bancoMasUsado !== 'N/A') ? bancoMasUsado : '';
    setFormData({ objeto: '', fecha: '', medio: '', cuotas: 1, tipo: '', banco: defaultBanco, cantidad: 1, precio: '', etiqueta: '', moneda: defaultMoneda, isFijo: isFijoDefault });
    setModalType(normalizedType);
    if (['eliminar', 'editar', 'crearEtiqueta', 'eliminarEtiqueta'].includes(type)) {
      if (type === 'editar') console.log('Gasto seleccionado:', item);
      setFormData({
        ...item,
        fecha: item.fecha ? item.fecha.split('/').reverse().join('-') : '',
        precio: item.precio?.replace('$', '').trim() || '',
        cuotas: item.isFijo ? (Number(item.cuotas) || '') : (item.tipo === 'debito' ? 1 : Number(item.cuotas)),
        etiqueta: etiqueta || item.etiqueta || ''
      });
    }
    setModalVisible(true);
  }, [bancoMasUsado, mydata?.monedaPreferida]);

  const handleCloseModal = useCallback(() => {
    setModalVisible(false);
    closeCalc();
    setFormData({ objeto: '', fecha: '', medio: '', cuotas: 1, tipo: '', banco: '', cantidad: 1, precio: '', moneda: mydata?.monedaPreferida || 'ARS' });
  }, [mydata?.monedaPreferida, closeCalc]);

  useEffect(() => {
    const cierreVencido = !mydata.cierre || mydata.cierre < new Date().toISOString().split('T')[0];
    if (!loading && cierreVencido) {
      setModalType('vencimiento');
      setModalVisible(true);
    }
  }, [loading, mydata.cierre]);

  // Abrir un modal pedido desde otra pantalla (ej. Reporte o barra lateral: { openModal: 'presupuesto' }).
  const location = useLocation();
  const navigate = useNavigate();
  const modalPedido = location.state?.openModal;
  useEffect(() => {
    if (loading || !modalPedido) return;
    openModal(modalPedido);
    navigate(location.pathname, { replace: true, state: null });
  }, [loading, modalPedido, openModal, navigate, location.pathname]);

  if (loading) return <PageSkeleton />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <CierreChecker />
      <Header
          totalGastado={totalGastado}
          onPresupuestoClick={() => openModal('presupuesto')}
          onFondosClick={() => openModal('fondos')}
        />
      <div
        className="main-content"
        style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
      >
        <PageHeader
          cierre={mydata.cierre}
          filterObject={filters.filterObject}
          setFilterObject={filters.setFilterObject}
          presupuestoMax={Number(mydata.presupuestoMensualMax || 0)}
          totalGastado={totalGastado}
          onPresupuestosClick={() => openModal('presupuesto')}
        />
        <KpiRow mydata={mydata} totalGastado={totalGastado} onFondosClick={() => openModal('fondos')} onCierreClick={() => openModal('vencimiento')} />
        <Table
          data={filteredData}
          mydata={mydata}
          openModal={openModal}
          total={totalGastado}
          uniqueBanks={uniqueBanks}
          uniqueMedios={uniqueMedios}
          uniqueEtiquetas={uniqueEtiquetas}
          uniqueMonedas={uniqueMonedas}
          saveItem={saveItem}
          filters={filters}
        />

        {modalVisible && modalType === 'presupuesto' && (
          <PresupuestosModal
            mydata={mydata}
            gastos={gastos}
            totalGastado={totalGastado}
            saveMyData={saveMyData}
            onClose={handleCloseModal}
          />
        )}
        {modalVisible && modalType === 'fondos' && (
          <FondosModal
            mydata={mydata}
            totalGastado={totalGastado}
            onSave={(total) => handleAgregarFondos({ target: { value: total } })}
            onClose={handleCloseModal}
          />
        )}
        {modalVisible && modalType === 'vencimiento' && (
          <CierreModal
            cierre={mydata.cierre}
            onSave={(fecha) => handleChangeCierre({ target: { value: fecha } })}
            onClose={handleCloseModal}
          />
        )}
        {modalVisible && !['presupuesto', 'fondos', 'vencimiento'].includes(modalType) && (
          <>
            <Modal
              formData={formData}
              mydata={mydata}
              data={gastos}
              setMyData={setMydata}
              saveMyData={saveMyData}
              setFormData={setFormData}
              handleSubmit={handleSubmit}
              handleDelete={handleDelete}
              handleDeleteEtiqueta={handleDeleteEtiqueta}
              setModalVisible={setModalVisible}
              handleEdit={handleEdit}
              handleCloseModal={handleCloseModal}
              handleChangeCierre={handleChangeCierre}
              handleAgregarFondos={handleAgregarFondos}
              handleCreateEtiqueta={handleCreateEtiqueta}
              totalGastado={totalGastado}
              modalType={modalType}
            />
            {!['vencimiento', 'fondos', 'crearEtiqueta', 'eliminarEtiqueta', 'eliminar'].includes(modalType) && (
              <button
                type="button"
                className="calc-fab"
                aria-label="Abrir calculadora"
                title="Calculadora"
                onClick={() => calc.toggle({ label: 'Usar como precio', onUse: (n) => setFormData((f) => ({ ...f, precio: String(n) })) })}
              >
                <LuCalculator size={26} />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default MainPage;
