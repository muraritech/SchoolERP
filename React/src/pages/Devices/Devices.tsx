import React, { useState, useEffect, useCallback } from 'react';
import deviceService, { AttendanceDevice, DeviceCreate, DeviceUpdate } from '../../services/deviceService';

const Devices: React.FC = () => {
  const [devices, setDevices] = useState<AttendanceDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingDevice, setEditingDevice] = useState<AttendanceDevice | null>(null);
  const [connecting, setConnecting] = useState<number | null>(null);
  const [formData, setFormData] = useState<DeviceCreate>({
    device_name: '',
    device_model: '',
    serial_number: '',
    ip_address: '',
    port: 6321,
    connection_type: 'TCP/IP',
    location: '',
  });

  const fetchDevices = useCallback(async () => {
    try {
      setLoading(true);
      const data = await deviceService.getDevices();
      setDevices(data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch devices');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  // Periodic heartbeat check
  useEffect(() => {
    const interval = setInterval(async () => {
      const connectedDevices = devices.filter(d => d.status === 'connected');
      for (const device of connectedDevices) {
        try {
          await deviceService.heartbeat(device.id);
        } catch (e) {
          console.error('Heartbeat failed for device', device.id);
        }
      }
      if (connectedDevices.length > 0) {
        fetchDevices();
      }
    }, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, [devices, fetchDevices]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    // Uniqueness check for serial number and IP address (only for create, not edit)
    if (!editingDevice) {
      const serialExists = devices.some(
        (d) => d.serial_number && d.serial_number.trim() !== '' && d.serial_number === formData.serial_number
      );
      if (serialExists) {
        setValidationError('Serial number must be unique.');
        return;
      }
      const ipExists = devices.some(
        (d) => d.ip_address && d.ip_address.trim() !== '' && d.ip_address === formData.ip_address
      );
      if (ipExists) {
        setValidationError('IP address must be unique.');
        return;
      }
    }
    try {
      if (editingDevice) {
        const updateData: DeviceUpdate = {
          device_name: formData.device_name,
          device_model: formData.device_model || undefined,
          serial_number: formData.serial_number || undefined,
          ip_address: formData.ip_address,
          port: formData.port,
          connection_type: formData.connection_type,
          location: formData.location || undefined,
        };
        await deviceService.updateDevice(editingDevice.id, updateData);
      } else {
        await deviceService.createDevice(formData);
      }
      setShowModal(false);
      resetForm();
      fetchDevices();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to save device');
    }
  };

  const handleConnect = async (device: AttendanceDevice) => {
    setConnecting(device.id);
    try {
      const result = await deviceService.connectDevice(device.id);
      if (result.status === 'connected') {
        setError(null);
      } else {
        setError(result.message);
      }
      fetchDevices();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to connect to device');
    } finally {
      setConnecting(null);
    }
  };

  const handleDisconnect = async (device: AttendanceDevice) => {
    setConnecting(device.id);
    try {
      await deviceService.disconnectDevice(device.id);
      fetchDevices();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to disconnect device');
    } finally {
      setConnecting(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this device?')) return;
    try {
      await deviceService.deleteDevice(id);
      fetchDevices();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete device');
    }
  };

  const handleEdit = (device: AttendanceDevice) => {
    setEditingDevice(device);
    setFormData({
      device_name: device.device_name,
      device_model: device.device_model || '',
      serial_number: device.serial_number || '',
      ip_address: device.ip_address,
      port: device.port,
      connection_type: device.connection_type,
      location: device.location || '',
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      device_name: '',
      device_model: '',
      serial_number: '',
      ip_address: '',
      port: 6321,
      connection_type: 'TCP/IP',
      location: '',
    });
    setEditingDevice(null);
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      connected: 'bg-green-100 text-green-800',
      disconnected: 'bg-gray-100 text-gray-800',
      error: 'bg-red-100 text-red-800',
    };
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full ${styles[status] || styles.disconnected}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString();
  };

  if (loading && devices.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance Devices</h1>
          <p className="text-gray-500">Manage RFID scanners and face recognition devices</p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowModal(true);
          }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 flex items-center gap-2"
        >
          <span>+</span> Add Device
        </button>
      </div>

      {/* Error Message */}
      {(error || validationError) && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex justify-between items-center">
          <span>{validationError || error}</span>
          <button onClick={() => { setError(null); setValidationError(null); }} className="text-red-500 hover:text-red-700">
            ×
          </button>
        </div>
      )}

      {/* Devices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {devices.map((device) => (
          <div
            key={device.id}
            className={`bg-white rounded-lg shadow-md border-2 ${
              device.status === 'connected' ? 'border-green-300' : 'border-gray-200'
            }`}
          >
            <div className="p-5">
              {/* Device Header */}
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{device.device_name}</h3>
                  <p className="text-sm text-gray-500">{device.device_model || 'Unknown Model'}</p>
                </div>
                {getStatusBadge(device.status)}
              </div>

              {/* Device Info */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center text-sm">
                  <span className="text-gray-500 w-24">Serial:</span>
                  <span className="text-gray-900 font-mono">{device.serial_number || '-'}</span>
                </div>
                <div className="flex items-center text-sm">
                  <span className="text-gray-500 w-24">IP Address:</span>
                  <span className="text-gray-900 font-mono">{device.ip_address}:{device.port}</span>
                </div>
                <div className="flex items-center text-sm">
                  <span className="text-gray-500 w-24">Type:</span>
                  <span className="text-gray-900">{device.connection_type}</span>
                </div>
                <div className="flex items-center text-sm">
                  <span className="text-gray-500 w-24">Location:</span>
                  <span className="text-gray-900">{device.location || '-'}</span>
                </div>
                {device.last_connected_at && (
                  <div className="flex items-center text-sm">
                    <span className="text-gray-500 w-24">Last Online:</span>
                    <span className="text-gray-900">{formatDateTime(device.last_connected_at)}</span>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-4 border-t border-gray-100">
                {device.status === 'connected' ? (
                  <button
                    onClick={() => handleDisconnect(device)}
                    disabled={connecting === device.id}
                    className="flex-1 px-3 py-2 text-sm bg-yellow-50 text-yellow-700 rounded-lg hover:bg-yellow-100 disabled:opacity-50"
                  >
                    {connecting === device.id ? 'Disconnecting...' : 'Disconnect'}
                  </button>
                ) : (
                  <button
                    onClick={() => handleConnect(device)}
                    disabled={connecting === device.id}
                    className="flex-1 px-3 py-2 text-sm bg-green-50 text-green-700 rounded-lg hover:bg-green-100 disabled:opacity-50"
                  >
                    {connecting === device.id ? 'Connecting...' : 'Connect'}
                  </button>
                )}
                <button
                  onClick={() => handleEdit(device)}
                  className="px-3 py-2 text-sm bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(device.id)}
                  className="px-3 py-2 text-sm bg-red-50 text-red-700 rounded-lg hover:bg-red-100"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}

        {devices.length === 0 && (
          <div className="col-span-full">
            <div className="bg-gray-50 rounded-lg p-8 text-center">
              <div className="text-4xl mb-4">📱</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Devices Configured</h3>
              <p className="text-gray-500 mb-4">
                Add your first RFID scanner or face recognition device to start tracking attendance.
              </p>
              <button
                onClick={() => {
                  resetForm();
                  setShowModal(true);
                }}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
              >
                Add Device
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingDevice ? 'Edit Device' : 'Add New Device'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Device Name *
                </label>
                <input
                  type="text"
                  value={formData.device_name}
                  onChange={(e) => setFormData({ ...formData, device_name: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., Main Gate Scanner"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Device Model
                  </label>
                  <input
                    type="text"
                    value={formData.device_model}
                    onChange={(e) => setFormData({ ...formData, device_model: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="e.g., SA-AI06"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Serial Number
                  </label>
                  <input
                    type="text"
                    value={formData.serial_number}
                    onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="e.g., AY SF05 070038"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    IP Address *
                  </label>
                  <input
                    type="text"
                    value={formData.ip_address}
                    onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="192.168.1.100"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Port *
                  </label>
                  <input
                    type="number"
                    value={formData.port}
                    onChange={(e) => setFormData({ ...formData, port: parseInt(e.target.value) || 6321 })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Connection Type
                </label>
                <select
                  value={formData.connection_type}
                  onChange={(e) => setFormData({ ...formData, connection_type: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="TCP/IP">TCP/IP</option>
                  <option value="RS485">RS485</option>
                  <option value="Wiegand">Wiegand</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., Main Entrance, Back Gate"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  {editingDevice ? 'Update' : 'Add Device'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Devices;
