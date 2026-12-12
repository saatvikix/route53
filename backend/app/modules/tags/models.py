from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import mapped_column, relationship
from app.core.database import Base, new_id


class HostedZoneTag(Base):
    __tablename__ = "hosted_zone_tags"
    
    __table_args__ = (UniqueConstraint("hosted_zone_id", "key", name="uq_hosted_zone_tag_key"),)
    
    id = mapped_column(String, primary_key=True, default=new_id)
    
    hosted_zone_id = mapped_column(ForeignKey("hosted_zones.id", ondelete="CASCADE"), nullable=False)
    
    key = mapped_column(String, nullable=False)
    
    value = mapped_column(String, default="", nullable=False)
    
    hosted_zone = relationship("HostedZone", back_populates="tags")
    

