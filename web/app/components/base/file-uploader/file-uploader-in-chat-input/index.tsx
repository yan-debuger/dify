import type { FileUpload } from '@/app/components/base/features/types'
import { IconButton } from '@langgenius/dify-ui/icon-button'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { TransferMethod } from '@/types/app'
import FileFromLinkOrLocal from '../file-from-link-or-local'

type FileUploaderInChatInputProps = {
  fileConfig: FileUpload
  readonly?: boolean
  unavailableDescriptionId?: string
}
const FileUploaderInChatInput = ({
  fileConfig,
  readonly,
  unavailableDescriptionId,
}: FileUploaderInChatInputProps) => {
  const { t } = useTranslation(['common'])
  const unavailable = readonly || !!unavailableDescriptionId
  const trigger = (
    <IconButton
      size="lg"
      aria-label={t(($) => $['fileUploader.uploadFromComputer'], { ns: 'common' })}
      aria-describedby={unavailableDescriptionId}
      className="shrink-0 focus-visible:-outline-offset-2 data-popup-open:bg-state-base-hover"
      disabled={unavailable}
      focusableWhenDisabled={!!unavailableDescriptionId && !readonly}
    >
      <span className="i-ri-attachment-line size-5" aria-hidden="true" />
    </IconButton>
  )

  return (
    <span className="inline-flex size-8 shrink-0 items-center justify-center">
      {unavailable ? (
        trigger
      ) : (
        <FileFromLinkOrLocal
          trigger={trigger}
          fileConfig={fileConfig}
          showFromLocal={fileConfig?.allowed_file_upload_methods?.includes(
            TransferMethod.local_file,
          )}
          showFromLink={fileConfig?.allowed_file_upload_methods?.includes(
            TransferMethod.remote_url,
          )}
        />
      )}
    </span>
  )
}

export default memo(FileUploaderInChatInput)
