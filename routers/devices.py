from fastapi import APIRouter, Depends, HTTPException, status, Request, Response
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
from services.device_listener import device_listener_manager, process_rfid_scan
import socket
import asyncio
import logging

logger = logging.getLogger(__name__)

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
    # Check if serial number already exists
    if device_data.serial_number:
        existing = db.query(AttendanceDevice).filter(
            AttendanceDevice.serial_number == device_data.serial_number
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Device with this serial number already exists"
            )
    
    device = AttendanceDevice(**device_data.model_dump())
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
            # Start health monitor + push registration for RFID scans
            await device_listener_manager.start_listener(
                device.id, device.ip_address, device.port, device.device_name,
                connection_type=device.connection_type or "TCP/IP",
                serial_number=device.serial_number,
            )
            return DeviceConnectionResponse(
                device_id=device.id,
                status="connected",
                message=f"Successfully connected to device at {device.ip_address}:{device.port}. Health monitor active, listening for RFID push data.",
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
        # Stop background TCP listener
        await device_listener_manager.stop_listener(device.id)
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

@router.get("/listener/status", response_model=List[dict])
async def get_listener_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get the status of all device RFID listeners."""
    devices = db.query(AttendanceDevice).filter(AttendanceDevice.is_active == True).all()
    results = []
    for device in devices:
        info = device_listener_manager.get_status(device.id)
        results.append({
            "id": device.id,
            "device_name": device.device_name,
            "ip_address": device.ip_address,
            "port": device.port,
            "status": device.status,
            "listener_active": device_listener_manager.is_listening(device.id),
            "monitor_active": info["monitor_active"],
            "raw_tcp_active": info["raw_tcp_active"],
            "push_registered": info["push_registered"],
        })
    return results


@router.post("/{device_id}/simulate-scan", response_model=dict)
async def simulate_rfid_scan(
    device_id: int,
    rfid_id: str,
    current_user: User = Depends(require_role(["super_admin", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Simulate an RFID scan on a device (for testing).
    Processes attendance as if the card was physically swiped.
    """
    device = db.query(AttendanceDevice).filter(AttendanceDevice.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    result = process_rfid_scan(rfid_id, device.id)
    return {
        "message": f"Simulated RFID scan for '{rfid_id}' on device '{device.device_name}'",
        "result": result,
    }


# ======================================================================
# ZKTeco ADMS Push Protocol Receiver
# ======================================================================
# The device pushes attendance transactions to our server.
# These endpoints do NOT require JWT auth -- the device authenticates
# itself via its serial number (SN parameter).
# ======================================================================

@router.get("/push/cdata", response_class=Response)
async def push_cdata_get(request: Request, db: Session = Depends(get_db)):
    """
    ZKTeco ADMS handshake / initial registration.
    The device sends GET /iclock/cdata?SN=xxx on boot.
    We respond with configuration parameters.
    """
    params = dict(request.query_params)
    sn = params.get("SN", params.get("sn", ""))
    logger.info(f"[Push] GET cdata from SN={sn}, params={params}")

    if not sn:
        return Response(content="UNKNOWN Device", media_type="text/plain")

    # Look up device by serial number
    device = db.query(AttendanceDevice).filter(
        AttendanceDevice.serial_number == sn
    ).first()

    if not device:
        # Auto-register unknown device if SN is provided
        logger.warning(f"[Push] Unknown device SN={sn}, auto-registering")
        device = AttendanceDevice(
            device_name=f"Auto-{sn}",
            serial_number=sn,
            ip_address=request.client.host if request.client else "unknown",
            port=0,
            connection_type="PUSH",
            status="connected",
            is_active=True,
            last_connected_at=datetime.utcnow(),
            last_heartbeat_at=datetime.utcnow(),
        )
        db.add(device)
        db.commit()
        db.refresh(device)

    # Update device status
    device.status = "connected"
    device.last_connected_at = datetime.utcnow()
    device.last_heartbeat_at = datetime.utcnow()
    if request.client:
        device.ip_address = request.client.host
    db.commit()

    # Register in the push device map
    device_listener_manager.register_push_device(sn, device.id)

    # Return ADMS configuration
    # GET OPTION FROM: means the device should get its config from us
    # STAMP means the last transaction stamp we have (0 = send all)
    # ATTLOGSTAMP and OPERLOGSTAMP are transaction watermarks
    config_lines = [
        f"GET OPTION FROM: {sn}",
        "ATTLOGStamp=0",
        "OPERLOGStamp=0",
        "ATTPHOTOStamp=0",
        "ErrorDelay=60",
        "Delay=10",
        "TransTimes=00:00;14:05",
        "TransInterval=1",
        "TransFlag=TransData AttLog",
        "Realtime=1",
        "TimeZone=5.5",
    ]
    body = "\r\n".join(config_lines)
    return Response(content=body, media_type="text/plain")


@router.post("/push/cdata", response_class=Response)
async def push_cdata_post(request: Request, db: Session = Depends(get_db)):
    """
    ZKTeco ADMS attendance data push.
    The device POSTs attendance log lines like:
        ATTLOG: pin=<rfid>\ttime=2026-03-17 09:15:30\tstatus=0\tverify=1
    """
    params = dict(request.query_params)
    sn = params.get("SN", params.get("sn", ""))
    table = params.get("table", "")
    body = (await request.body()).decode("utf-8", errors="ignore")

    logger.info(f"[Push] POST cdata SN={sn}, table={table}, body_len={len(body)}")
    logger.debug(f"[Push] Body:\n{body[:2000]}")

    if not sn:
        return Response(content="UNKNOWN Device", media_type="text/plain")

    # Look up device
    device = db.query(AttendanceDevice).filter(
        AttendanceDevice.serial_number == sn
    ).first()

    device_id = device.id if device else None
    if device:
        device.last_heartbeat_at = datetime.utcnow()
        device.status = "connected"
        db.commit()

    processed = 0
    errors = 0

    if table.upper() in ("ATTLOG", ""):
        # Parse attendance log lines
        for line in body.strip().split("\n"):
            line = line.strip()
            if not line:
                continue

            try:
                # Format varies by firmware.  Common formats:
                # pin\ttime\tstatus\tverify\tworkcode\treserved
                # or: pin=xxx\ttime=xxx\tstatus=xxx...
                fields = {}
                parts = line.split("\t")

                if "=" in parts[0]:
                    # Key=value format
                    for part in parts:
                        if "=" in part:
                            k, v = part.split("=", 1)
                            fields[k.strip().lower()] = v.strip()
                else:
                    # Positional format: pin, time, status, verify, ...
                    if len(parts) >= 2:
                        fields["pin"] = parts[0].strip()
                        fields["time"] = parts[1].strip()
                        if len(parts) >= 3:
                            fields["status"] = parts[2].strip()

                rfid = fields.get("pin", "")
                time_str = fields.get("time", "")

                if not rfid:
                    logger.warning(f"[Push] No RFID in line: {line}")
                    continue

                scan_time = None
                if time_str:
                    try:
                        scan_time = datetime.strptime(time_str, "%Y-%m-%d %H:%M:%S")
                    except ValueError:
                        try:
                            scan_time = datetime.strptime(time_str, "%Y-%m-%dT%H:%M:%S")
                        except ValueError:
                            logger.warning(f"[Push] Bad time format: {time_str}")

                result = process_rfid_scan(rfid, device_id, scan_time)
                if result["status"] != "error":
                    processed += 1
                else:
                    errors += 1
                    logger.warning(
                        f"[Push] RFID {rfid} error: {result.get('message', '')}"
                    )

            except Exception as exc:
                errors += 1
                logger.exception(f"[Push] Error parsing line: {line}")

    logger.info(f"[Push] SN={sn}: processed={processed}, errors={errors}")

    # Device expects "OK" response
    return Response(content=f"OK: {processed}", media_type="text/plain")


@router.get("/push/getrequest", response_class=Response)
async def push_getrequest(request: Request, db: Session = Depends(get_db)):
    """
    ZKTeco ADMS command queue.
    Device polls this endpoint to get pending commands.
    We return empty (no commands) to keep it happy and connected.
    """
    params = dict(request.query_params)
    sn = params.get("SN", params.get("sn", ""))
    logger.debug(f"[Push] GET getrequest SN={sn}")

    if sn:
        device = db.query(AttendanceDevice).filter(
            AttendanceDevice.serial_number == sn
        ).first()
        if device:
            device.last_heartbeat_at = datetime.utcnow()
            device.status = "connected"
            db.commit()

    # Return empty OK -- no pending commands
    return Response(content="OK", media_type="text/plain")


@router.post("/push/devicecmd", response_class=Response)
async def push_devicecmd(request: Request):
    """
    ZKTeco ADMS device command response endpoint.
    Device sends results of previously issued commands here.
    """
    params = dict(request.query_params)
    sn = params.get("SN", params.get("sn", ""))
    body = (await request.body()).decode("utf-8", errors="ignore")
    logger.info(f"[Push] POST devicecmd SN={sn}, body={body[:500]}")
    return Response(content="OK", media_type="text/plain")