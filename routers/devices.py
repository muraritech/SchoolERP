from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import AttendanceDevice, User
from schemas import (
    AttendanceDeviceCreate, AttendanceDeviceUpdate, AttendanceDeviceResponse,
    DeviceConnectionRequest, DeviceConnectionResponse
)
from auth import get_current_user, require_role
from typing import List
from datetime import datetime
import socket
import asyncio

router = APIRouter(prefix="/api/devices", tags=["Attendance Devices"])


async def check_device_connection(ip_address: str, port: int, timeout: float = 5.0) -> bool:
    """
    Attempt to connect to the device via TCP/IP.
    Returns True if connection successful, False otherwise.
    """
    try:
        # Create socket with timeout
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(timeout)
        result = sock.connect_ex((ip_address, port))
        sock.close()
        return result == 0
    except Exception:
        return False


@router.post("/", response_model=AttendanceDeviceResponse, status_code=status.HTTP_201_CREATED)
async def create_device(
    device_data: AttendanceDeviceCreate,
    current_user: User = Depends(require_role(["super_admin", "admin"])),
    db: Session = Depends(get_db)
):
    """Create a new attendance device."""
    # Normalize incoming identifiers before uniqueness checks
    normalized_serial = device_data.serial_number.strip() if device_data.serial_number else None
    normalized_ip = device_data.ip_address.strip()

    # Check if serial number already exists
    if normalized_serial:
        existing = db.query(AttendanceDevice).filter(
            AttendanceDevice.serial_number == normalized_serial
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Device with this serial number already exists"
            )

    # Check if IP address already exists
    existing_ip = db.query(AttendanceDevice).filter(
        AttendanceDevice.ip_address == normalized_ip
    ).first()
    if existing_ip:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Device with this IP address already exists"
        )

    device_payload = device_data.model_dump()
    device_payload["serial_number"] = normalized_serial
    device_payload["ip_address"] = normalized_ip
    
    device = AttendanceDevice(**device_payload)
    db.add(device)
    db.commit()
    db.refresh(device)
    return device


@router.get("/", response_model=List[AttendanceDeviceResponse])
async def list_devices(
    is_active: bool = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all attendance devices."""
    query = db.query(AttendanceDevice)
    if is_active is not None:
        query = query.filter(AttendanceDevice.is_active == is_active)
    return query.order_by(AttendanceDevice.device_name).all()


@router.get("/{device_id}", response_model=AttendanceDeviceResponse)
async def get_device(
    device_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific device by ID."""
    device = db.query(AttendanceDevice).filter(AttendanceDevice.id == device_id).first()
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Device not found"
        )
    return device


@router.put("/{device_id}", response_model=AttendanceDeviceResponse)
async def update_device(
    device_id: int,
    device_data: AttendanceDeviceUpdate,
    current_user: User = Depends(require_role(["super_admin", "admin"])),
    db: Session = Depends(get_db)
):
    """Update a device."""
    device = db.query(AttendanceDevice).filter(AttendanceDevice.id == device_id).first()
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Device not found"
        )
    
    update_data = device_data.model_dump(exclude_unset=True)

    if "serial_number" in update_data:
        serial_number = update_data["serial_number"]
        normalized_serial = serial_number.strip() if serial_number else None
        update_data["serial_number"] = normalized_serial

        if normalized_serial:
            existing_serial = db.query(AttendanceDevice).filter(
                AttendanceDevice.serial_number == normalized_serial,
                AttendanceDevice.id != device_id
            ).first()
            if existing_serial:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Device with this serial number already exists"
                )

    if "ip_address" in update_data and update_data["ip_address"] is not None:
        normalized_ip = update_data["ip_address"].strip()
        update_data["ip_address"] = normalized_ip

        existing_ip = db.query(AttendanceDevice).filter(
            AttendanceDevice.ip_address == normalized_ip,
            AttendanceDevice.id != device_id
        ).first()
        if existing_ip:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Device with this IP address already exists"
            )

    for field, value in update_data.items():
        setattr(device, field, value)
    
    device.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(device)
    return device


@router.delete("/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device(
    device_id: int,
    current_user: User = Depends(require_role(["super_admin", "admin"])),
    db: Session = Depends(get_db)
):
    """Delete a device."""
    device = db.query(AttendanceDevice).filter(AttendanceDevice.id == device_id).first()
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Device not found"
        )
    
    db.delete(device)
    db.commit()


@router.post("/{device_id}/connect", response_model=DeviceConnectionResponse)
async def connect_device(
    device_id: int,
    request: DeviceConnectionRequest,
    current_user: User = Depends(require_role(["super_admin", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Connect to or disconnect from a device.
    For connect: attempts TCP/IP connection to verify device is reachable.
    """
    device = db.query(AttendanceDevice).filter(AttendanceDevice.id == device_id).first()
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Device not found"
        )
    
    if request.action == "connect":
        # Try to connect to the device
        is_connected = await check_device_connection(device.ip_address, device.port)
        
        if is_connected:
            device.status = "connected"
            device.last_connected_at = datetime.utcnow()
            device.last_heartbeat_at = datetime.utcnow()
            db.commit()
            return DeviceConnectionResponse(
                device_id=device.id,
                status="connected",
                message=f"Successfully connected to device at {device.ip_address}:{device.port}",
                connected_at=device.last_connected_at
            )
        else:
            device.status = "error"
            db.commit()
            return DeviceConnectionResponse(
                device_id=device.id,
                status="error",
                message=f"Unable to connect to device at {device.ip_address}:{device.port}. Please verify device is online and IP/Port is correct.",
                connected_at=None
            )
    
    elif request.action == "disconnect":
        device.status = "disconnected"
        db.commit()
        return DeviceConnectionResponse(
            device_id=device.id,
            status="disconnected",
            message="Device disconnected",
            connected_at=None
        )
    
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid action. Use 'connect' or 'disconnect'"
        )


@router.post("/{device_id}/heartbeat", response_model=DeviceConnectionResponse)
async def device_heartbeat(
    device_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update device heartbeat - can be called periodically to check device status.
    """
    device = db.query(AttendanceDevice).filter(AttendanceDevice.id == device_id).first()
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Device not found"
        )
    
    # Check if device is still reachable
    is_connected = await check_device_connection(device.ip_address, device.port)
    
    if is_connected:
        device.status = "connected"
        device.last_heartbeat_at = datetime.utcnow()
        message = "Device is online"
    else:
        device.status = "disconnected"
        message = "Device is offline"
    
    db.commit()
    db.refresh(device)
    
    return DeviceConnectionResponse(
        device_id=device.id,
        status=device.status,
        message=message,
        connected_at=device.last_connected_at
    )


@router.get("/status/all", response_model=List[dict])
async def get_all_device_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get status of all active devices."""
    devices = db.query(AttendanceDevice).filter(AttendanceDevice.is_active == True).all()
    
    results = []
    for device in devices:
        # Update heartbeat status
        is_connected = await check_device_connection(device.ip_address, device.port, timeout=2.0)
        
        if is_connected:
            device.status = "connected"
            device.last_heartbeat_at = datetime.utcnow()
        else:
            device.status = "disconnected"
        
        results.append({
            "id": device.id,
            "device_name": device.device_name,
            "ip_address": device.ip_address,
            "port": device.port,
            "location": device.location,
            "status": device.status,
            "last_heartbeat_at": device.last_heartbeat_at
        })
    
    db.commit()
    return results
