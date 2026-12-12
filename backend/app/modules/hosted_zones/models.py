from sqlalchemy import Boolean, DateTime, ForeignKey, String
from sqlalchemy.orm import mapped_column, relationship
from app.core.database import Base, enum_column, new_zone_id, utcnow
from app.core.enums import ZoneTier, ZoneType


class HostedZone(Base):
    __tablename__ = "hosted_zones"
    id = mapped_column(String, primary_key=True, default=new_zone_id)
    
    user_id = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    
    domain_name = mapped_column(String(253), nullable=False, index=True)
    
    tier = mapped_column(enum_column(ZoneTier, "zone_tier"), default=ZoneTier.STANDARD, nullable=False)
    
    zone_type = mapped_column(enum_column(ZoneType, "zone_type"), nullable=False)
    
    description = mapped_column(String(256), nullable=True)
    
    created_by = mapped_column(String, default="Route 53", nullable=False)
    
    query_log_enabled = mapped_column(Boolean, default=False, nullable=False)
    
    query_log_destination = mapped_column(String, nullable=True)
    
    change_history_enabled = mapped_column(Boolean, default=False, nullable=False)
    
    created_at = mapped_column(DateTime, default=utcnow, nullable=False)
    
    updated_at = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)
    
    user = relationship("User", back_populates="hosted_zones")
    
    records = relationship("DNSRecord", back_populates="hosted_zone", cascade="all, delete-orphan", passive_deletes=True)
    
    tags = relationship("HostedZoneTag", back_populates="hosted_zone", cascade="all, delete-orphan", passive_deletes=True)
    
    changes = relationship("ChangeHistory", back_populates="hosted_zone", cascade="all, delete-orphan", passive_deletes=True)
    
