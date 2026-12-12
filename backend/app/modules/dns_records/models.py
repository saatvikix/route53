from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import mapped_column, relationship
from app.core.database import Base, enum_column, new_id, utcnow
from app.core.enums import RecordType, RoutingPolicy


def default_ttl(context):
    return None if context.get_current_parameters().get("is_alias") else 300


class DNSRecord(Base):
    __tablename__ = "dns_records"
    
    __table_args__ = (CheckConstraint("ttl >= 0", name="ck_dns_records_ttl_nonnegative"),)
    
    id = mapped_column(String, primary_key=True, default=new_id)
    
    hosted_zone_id = mapped_column(ForeignKey("hosted_zones.id", ondelete="CASCADE"), nullable=False, index=True)
    
    record_name = mapped_column(String(253), nullable=False)
    
    record_type = mapped_column(enum_column(RecordType, "record_type"), nullable=False)
    
    routing_policy = mapped_column(enum_column(RoutingPolicy, "routing_policy"), default=RoutingPolicy.SIMPLE, nullable=False)
    
    differentiator = mapped_column(String, nullable=True)
    
    is_alias = mapped_column(Boolean, default=False, nullable=False)
    
    values = mapped_column(JSON(none_as_null=True), nullable=True)
    
    ttl = mapped_column(Integer().evaluates_none(), nullable=True, default=default_ttl)
    
    alias_endpoint_type = mapped_column(String, nullable=True)
    
    alias_region = mapped_column(String, nullable=True)
    
    alias_target = mapped_column(String, nullable=True)
    
    health_check_id = mapped_column(String, nullable=True)
    
    evaluate_target_health = mapped_column(Boolean, nullable=True)
    
    routing_config = mapped_column(JSON(none_as_null=True), nullable=True)
    
    is_protected = mapped_column(Boolean, default=False, nullable=False)
    
    protection_comment = mapped_column(String(256), nullable=True)
    
    created_at = mapped_column(DateTime, default=utcnow, nullable=False)
    
    updated_at = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)
    
    hosted_zone = relationship("HostedZone", back_populates="records")
